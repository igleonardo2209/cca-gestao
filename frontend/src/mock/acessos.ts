import { identificacao } from '../app/features/usuarios/modelos';
import {
  Acesso,
  AlertaSeguranca,
  ChaveDoisFatores,
  EventoAcesso,
  PainelSeguranca,
  SegurancaDaConta,
  SessaoAberta,
  TipoAlerta,
} from '../app/features/seguranca/modelos';
import { listarAuditoria } from './auditoria';
import { avisar, comPermissao, darBaixa, liberado } from './avisar';
import type { Banco, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { conferirCodigo, novoSegredo } from './totp';

export type AcessoGravado = Omit<Acesso, 'quem' | 'rota'> & {
  colaboradorId: number | null;
  rota?: string;
};
export interface SessaoGravada {
  id: number;
  colaboradorId: number;
  aparelho: string;
  inicio: string;
  ultimo: string;
}
export interface DoisFatores {
  segredo: string;
  ativo: boolean;
  /** Último código aceito: ele não vale de novo. */
  ultimo: number;
  reservas: string[];
}

const MINUTO = 60_000;
const JANELA = 15 * MINUTO;
const MAX_TENTATIVAS = 5;
const BLOQUEIO = 15 * MINUTO;
/** Vale para o aparelho, somando todas as contas: barra quem testa uma senha em muitas pessoas. */
const MAX_POR_APARELHO = 10;
const MAX_NEGADOS = 5;
const VALIDADE_CODIGO = 5 * MINUTO;
/** Mesmo em uso, a sessão termina e a pessoa entra de novo. */
const HORAS_MAXIMAS = 12;
/** O navegador guarda pouco. No servidor, o registro vence por prazo, não por quantidade. */
const MAX_REGISTROS = 300;

const agora = () => new Date().toISOString();
const recente = (em: string, ms: number) => Date.now() - Date.parse(em) < ms;
export const proximoId = (l: { id: number }[]) => (l.at(-1)?.id ?? 0) + 1;

/** "Safari · iPhone". Só o bastante para a pessoa reconhecer o aparelho. */
export function aparelhoAtual(ua = navigator.userAgent): string {
  const achar = (l: [RegExp, string][]) => l.find(([r]) => r.test(ua))?.[1];
  const programa = achar([
    [/Edg/, 'Edge'],
    [/Firefox|FxiOS/, 'Firefox'],
    [/Chrome|CriOS/, 'Chrome'],
    [/Safari/, 'Safari'],
  ]);
  const sistema = achar([
    [/iPhone/, 'iPhone'],
    [/iPad/, 'iPad'],
    [/Android/, 'Android'],
    [/Mac/, 'Mac'],
    [/Windows/, 'Windows'],
    [/Linux/, 'Linux'],
  ]);
  return [programa, sistema].filter(Boolean).join(' · ') || 'Navegador';
}

export function anotarAcesso(
  b: Banco,
  evento: EventoAcesso,
  colaboradorId: number | null,
  aparelho = aparelhoAtual(),
  rota?: string,
): void {
  b.acessos.push({ id: proximoId(b.acessos), em: agora(), evento, colaboradorId, aparelho, rota });
  b.acessos = b.acessos.slice(-MAX_REGISTROS);
}

export function alertar(
  b: Banco,
  tipo: TipoAlerta,
  dados: AlertaSeguranca['dados'],
  rota: string | null = null,
): void {
  // O mesmo problema, ainda sem tratamento, não vira outro alerta.
  const igual = (a: AlertaSeguranca) =>
    a.tipo === tipo && !a.tratado && JSON.stringify(a.dados) === JSON.stringify(dados);
  if (b.alertas.some(igual)) return;
  b.alertas.push({ id: proximoId(b.alertas), tipo, em: agora(), dados, rota, tratado: null });
  // A conta bloqueada já tem aviso próprio, que leva direto ao desbloqueio.
  if (tipo !== 'CONTA_BLOQUEADA')
    avisar(b, comPermissao('seguranca:ver'), {
      tipo: 'REGISTRO',
      texto: 'ALERTA_SEGURANCA',
      dados: {},
      rota: '/seguranca',
    });
}

// ───────────── Entrada ─────────────

export const bloqueada = (u: UsuarioSimulado): boolean =>
  u.bloqueado && (!u.bloqueadoAte || Date.now() < Date.parse(u.bloqueadoAte));
export function desbloquear(b: Banco, u: UsuarioSimulado): void {
  if (u.bloqueado) darBaixa(b, `conta-${u.colaboradorId}`);
  Object.assign(u, { bloqueado: false, bloqueadoAte: undefined, tentativas: 0 });
}

/** Soma um erro à conta e, na quinta vez, bloqueia. Devolve o código de erro a mostrar. */
export function errar(b: Banco, u: UsuarioSimulado, evento: EventoAcesso, codigo: string): Falha {
  anotarAcesso(b, evento, u.colaboradorId);
  u.tentativas += 1;
  if (u.tentativas < MAX_TENTATIVAS) return new Falha(400, codigo);
  u.bloqueado = true;
  u.bloqueadoAte = new Date(Date.now() + BLOQUEIO).toISOString();
  b.codigoPendente = null;
  encerrarSessoes(b, u);
  anotarAcesso(b, 'CONTA_BLOQUEADA', u.colaboradorId);
  alertar(b, 'CONTA_BLOQUEADA', { nome: u.nome }, `/usuarios/${u.colaboradorId}`);
  avisar(b, comPermissao('usuarios:ver'), {
    tipo: 'REGISTRO',
    texto: 'CONTA_BLOQUEADA',
    dados: { nome: u.nome },
    rota: `/usuarios/${u.colaboradorId}`,
    chaves: [`conta-${u.colaboradorId}`],
  });
  return new Falha(401, 'conta_bloqueada');
}
const recusar = (f: Falha) => new Falha(401, f.codigo);

function conferirRitmo(b: Banco): void {
  const aparelho = aparelhoAtual();
  const erros = b.acessos.filter(
    (a) =>
      ['SENHA_ERRADA', 'CODIGO_ERRADO', 'CONTA_INEXISTENTE'].includes(a.evento) &&
      a.aparelho === aparelho &&
      recente(a.em, JANELA),
  ).length;
  if (erros < MAX_POR_APARELHO) return;
  alertar(b, 'RAJADA_LOGIN', { aparelho });
  throw new Falha(429, 'muitas_tentativas');
}

function abrirSessao(b: Banco, u: UsuarioSimulado): void {
  u.tentativas = 0;
  u.ultimoAcesso = agora();
  // Quem sai sem usar o botão deixa a sessão deste navegador para trás.
  b.sessoes = b.sessoes.filter((s) => s.id !== b.sessaoId);
  const id = Math.max(b.sessaoId ?? 0, ...b.sessoes.map((s) => s.id)) + 1;
  b.sessoes.push({
    id,
    colaboradorId: u.colaboradorId,
    aparelho: aparelhoAtual(),
    inicio: agora(),
    ultimo: agora(),
  });
  b.sessaoId = id;
  b.sessao = identificacao(u);
  b.codigoPendente = null;
  anotarAcesso(b, 'ENTROU', u.colaboradorId);
}

/** Primeira etapa. Devolve a pessoa, ou `null` quando ainda falta o código. */
export function entrar(b: Banco, login: string, senha: string): UsuarioSimulado | null {
  conferirRitmo(b);
  const u = b.usuarios.find(
    (x) => !!login.trim() && [x.email, x.usuario].includes(login.trim().toLowerCase()),
  );
  if (!u) {
    // O que foi digitado não é guardado: às vezes é a senha, no campo errado.
    anotarAcesso(b, 'CONTA_INEXISTENTE', null);
    throw new Falha(401, 'credenciais');
  }
  if (bloqueada(u)) throw new Falha(401, 'conta_bloqueada');
  if (u.bloqueado) desbloquear(b, u);
  if (u.senha !== senha) throw recusar(errar(b, u, 'SENHA_ERRADA', 'credenciais'));
  if (!liberado(b, u)) throw new Falha(401, 'conta_desativada');
  if (u.doisFatores?.ativo) {
    b.codigoPendente = { email: identificacao(u), em: agora() };
    return null;
  }
  abrirSessao(b, u);
  return u;
}

/** Aceita o código do aplicativo ou um de reserva, que se gasta. */
function codigoCerto(u: UsuarioSimulado, codigo: string): boolean {
  const d = u.doisFatores!;
  const limpo = codigo.replace(/[\s-]/g, '').toLowerCase();
  if (d.reservas.includes(limpo)) {
    d.reservas = d.reservas.filter((r) => r !== limpo);
    return true;
  }
  const passo = conferirCodigo(d.segredo, limpo, d.ultimo);
  if (passo === null) return false;
  d.ultimo = passo;
  return true;
}

/** Segunda etapa. */
export function entrarComCodigo(b: Banco, codigo: string): UsuarioSimulado {
  conferirRitmo(b);
  const p = b.codigoPendente;
  const u = b.usuarios.find((x) => identificacao(x) === p?.email);
  if (!p || !u || !u.doisFatores?.ativo || !recente(p.em, VALIDADE_CODIGO)) {
    b.codigoPendente = null;
    throw new Falha(401, 'codigo_vencido');
  }
  if (bloqueada(u)) throw new Falha(401, 'conta_bloqueada');
  if (!codigoCerto(u, String(codigo))) {
    const f = errar(b, u, 'CODIGO_ERRADO', 'codigo_incorreto');
    throw recusar(f);
  }
  abrirSessao(b, u);
  return u;
}

// ───────────── Sessões ─────────────

export function sair(b: Banco, u: UsuarioSimulado): void {
  anotarAcesso(b, 'SAIU', u.colaboradorId);
  b.sessoes = b.sessoes.filter((s) => s.id !== b.sessaoId);
  b.sessao = b.sessaoId = null;
}
/** Tira a pessoa de todos os aparelhos, menos do informado. */
export function encerrarSessoes(b: Banco, u: UsuarioSimulado, menos: number | null = null): void {
  const fora = b.sessoes.filter((s) => s.colaboradorId === u.colaboradorId && s.id !== menos);
  for (const s of fora) anotarAcesso(b, 'SESSAO_ENCERRADA', u.colaboradorId, s.aparelho);
  b.sessoes = b.sessoes.filter((s) => !fora.includes(s));
}
const DIA = 24 * 60 * MINUTO;
/** Na TV ninguém entra de novo toda manhã: a sessão cai se ela ficar um mês desligada. */
const DIAS_TV = { parada: 30, maximo: 180 };
const daTv = (b: Banco, s: SessaoGravada) =>
  b.usuarios.some((x) => x.colaboradorId === s.colaboradorId && x.cargo === 'PAINEL');
const vencida = (b: Banco, s: SessaoGravada) =>
  daTv(b, s)
    ? !recente(s.ultimo, DIAS_TV.parada * DIA) || !recente(s.inicio, DIAS_TV.maximo * DIA)
    : passou(b, s);
const passou = (b: Banco, s: SessaoGravada) =>
  !recente(s.ultimo, b.configuracao.seguranca.sessaoMinutos * MINUTO) ||
  !recente(s.inicio, HORAS_MAXIMAS * 60 * MINUTO);

/** Encerra as paradas há muito tempo. `uso` renova a atual; a consulta automática do sino não conta. */
export function conferirSessoes(b: Banco, uso: boolean): void {
  for (const s of b.sessoes.filter((x) => vencida(b, x)))
    anotarAcesso(b, 'EXPIROU', s.colaboradorId, s.aparelho);
  const podeEntrar = (s: SessaoGravada) =>
    b.usuarios.some((x) => x.colaboradorId === s.colaboradorId && liberado(b, x));
  b.sessoes = b.sessoes.filter((s) => !vencida(b, s) && podeEntrar(s));
  const atual = b.sessoes.find((s) => s.id === b.sessaoId);
  if (atual && uso) atual.ultimo = agora();
}
export function usuarioDaSessao(b: Banco): UsuarioSimulado {
  const s = b.sessoes.find((x) => x.id === b.sessaoId);
  const u = b.usuarios.find(
    (x) => identificacao(x) === b.sessao && x.colaboradorId === s?.colaboradorId,
  );
  if (!u || !liberado(b, u)) throw new Falha(401, 'sessao_expirada');
  return u;
}
const abertas = (b: Banco, quem?: UsuarioSimulado): SessaoAberta[] =>
  b.sessoes
    .filter((s) => !quem || s.colaboradorId === quem.colaboradorId)
    .map((s) => {
      const { nome, cargo } = b.usuarios.find((x) => x.colaboradorId === s.colaboradorId)!;
      return { ...s, nome, cargo, atual: s.id === b.sessaoId };
    })
    .sort((x, y) => Number(y.atual) - Number(x.atual) || y.ultimo.localeCompare(x.ultimo));

function encerrarUma(b: Banco, id: number, quem?: UsuarioSimulado): void {
  const s = b.sessoes.find((x) => x.id === id);
  if (!s || (quem && s.colaboradorId !== quem.colaboradorId))
    throw new Falha(404, 'nao_encontrado');
  if (id === b.sessaoId) throw new Falha(409, 'sessao_atual');
  b.sessoes = b.sessoes.filter((x) => x !== s);
  anotarAcesso(b, 'SESSAO_ENCERRADA', s.colaboradorId, s.aparelho);
}

/** Toda recusa por falta de permissão conta. A tela não oferece o que o cargo não pode: insistir é estranho. */
export function anotarNegado(b: Banco, u: UsuarioSimulado, rota: string): void {
  anotarAcesso(b, 'NEGADO', u.colaboradorId, aparelhoAtual(), rota.replace(/\/\d+/g, '/{id}'));
  const n = b.acessos.filter(
    (a) => a.evento === 'NEGADO' && a.colaboradorId === u.colaboradorId && recente(a.em, JANELA),
  ).length;
  if (n >= MAX_NEGADOS)
    alertar(b, 'ACESSOS_NEGADOS', { nome: u.nome }, `/usuarios/${u.colaboradorId}`);
}

// ───────────── Verificação em duas etapas ─────────────

const conta = (b: Banco, u: UsuarioSimulado): SegurancaDaConta => ({
  doisFatores: !!u.doisFatores?.ativo,
  reservas: u.doisFatores?.ativo ? u.doisFatores.reservas.length : 0,
  sessoes: abertas(b, u),
});
function novasReservas(): string[] {
  const letras = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from({ length: 8 }, () =>
    [...crypto.getRandomValues(new Uint32Array(8))].map((n) => letras[n % letras.length]).join(''),
  );
}
export function desligarDoisFatores(b: Banco, u: UsuarioSimulado): void {
  if (!u.doisFatores?.ativo) throw new Falha(409, 'dois_fatores_desligado');
  delete u.doisFatores;
  anotarAcesso(b, 'DOIS_FATORES_DESLIGADO', u.colaboradorId);
}

/** Confirma que é mesmo a pessoa: cada erro conta para o bloqueio. */
export function conferirSenha(b: Banco, u: UsuarioSimulado, senha: unknown): void {
  if (senha !== u.senha) throw errar(b, u, 'SENHA_ERRADA', 'senha_atual_incorreta');
}

export function rotasConta(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  u: UsuarioSimulado,
): unknown {
  const c = (corpo ?? {}) as { senha?: string; codigo?: string };
  const comSenha = () => conferirSenha(b, u, c.senha);
  const sessao = /^DELETE \/api\/conta\/sessoes\/(\d+)$/.exec(`${metodo} ${url}`);
  if (sessao) {
    encerrarUma(b, Number(sessao[1]), u);
    return conta(b, u);
  }
  switch (`${metodo} ${url}`) {
    case 'GET /api/conta/seguranca':
      return conta(b, u);
    case 'DELETE /api/conta/sessoes':
      encerrarSessoes(b, u, b.sessaoId);
      return conta(b, u);
    case 'POST /api/conta/dois-fatores': {
      if (u.doisFatores?.ativo) throw new Falha(409, 'dois_fatores_ligado');
      comSenha();
      const segredo = novoSegredo();
      u.doisFatores = { segredo, ativo: false, ultimo: 0, reservas: [] };
      const nome = encodeURIComponent(`CCA Gestão:${identificacao(u)}`);
      return {
        segredo,
        uri: `otpauth://totp/${nome}?secret=${segredo}&issuer=${encodeURIComponent('CCA Gestão')}`,
      } satisfies ChaveDoisFatores;
    }
    case 'PUT /api/conta/dois-fatores': {
      const d = u.doisFatores;
      if (!d || d.ativo) throw new Falha(409, 'dois_fatores_ligado');
      const passo = conferirCodigo(d.segredo, String(c.codigo).replace(/\s/g, ''), d.ultimo);
      if (passo === null) throw errar(b, u, 'CODIGO_ERRADO', 'codigo_incorreto');
      Object.assign(d, { ativo: true, ultimo: passo, reservas: novasReservas() });
      u.tentativas = 0;
      anotarAcesso(b, 'DOIS_FATORES_LIGADO', u.colaboradorId);
      return { reservas: d.reservas };
    }
    case 'POST /api/conta/dois-fatores/desligar':
      comSenha();
      u.tentativas = 0;
      desligarDoisFatores(b, u);
      return conta(b, u);
  }
  return undefined;
}

// ───────────── Página de segurança ─────────────

export function rotasSeguranca(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const rota = /^\/api\/seguranca(?:\/(alertas|acessos|sessoes|auditoria)(?:\/(\d+))?)?$/.exec(url);
  if (!rota) return undefined;
  exigir('seguranca:ver');
  const [, parte, id] = rota;
  if (!parte && metodo === 'GET') {
    const ativos = b.usuarios.filter((x) => liberado(b, x));
    return {
      alertas: [...b.alertas].reverse(),
      usuarios: ativos.length,
      comDoisFatores: ativos.filter((x) => x.doisFatores?.ativo).length,
      bloqueadas: ativos.filter(bloqueada).length,
      sessoes: b.sessoes.length,
    } satisfies PainelSeguranca;
  }
  if (parte === 'alertas' && id && metodo === 'PUT') {
    const a = b.alertas.find((x) => x.id === Number(id));
    if (!a) throw new Falha(404, 'nao_encontrado');
    if (a.tratado) throw new Falha(409, 'alerta_tratado');
    const conclusao = String((corpo as { conclusao: string }).conclusao ?? '').trim();
    exigirValido(conclusao && conclusao.length <= 500);
    a.tratado = { por: u.nome, em: agora(), conclusao };
    return a;
  }
  if (parte === 'acessos' && !id && metodo === 'GET')
    return b.acessos
      .map(({ colaboradorId, rota = null, ...a }): Acesso => ({
        ...a,
        rota,
        quem: b.usuarios.find((x) => x.colaboradorId === colaboradorId)?.nome ?? '',
      }))
      .reverse();
  if (parte === 'auditoria' && !id && metodo === 'GET') return listarAuditoria(b);
  if (parte === 'sessoes') {
    if (metodo === 'DELETE' && id) encerrarUma(b, Number(id));
    else if (metodo !== 'GET' || id) return undefined;
    return abertas(b);
  }
  return undefined;
}
