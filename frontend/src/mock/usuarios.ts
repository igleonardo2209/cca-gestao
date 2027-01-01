import { Cargo, PREFERENCIAS_PADRAO } from '../app/core/modelos';
import { fotoDe } from './fotos';
import {
  cabe,
  CargoEditavel,
  CARGOS_DE_ACESSO,
  CARGOS_EDITAVEIS,
  daAula,
  ComSenha,
  DadosAcesso,
  Mudanca,
  PERMISSOES,
  PermissoesCargo,
  PessoaSemAcesso,
  RegraCargo,
  Usuario,
  UsuarioResumo,
  identificacao,
} from '../app/features/usuarios/modelos';
import {
  bloqueada,
  conferirSenha,
  desbloquear,
  desligarDoisFatores,
  encerrarSessoes,
} from './acessos';
import { avisar, comPermissao, darBaixa, liberado } from './avisar';
import { Banco, CARGOS_PADRAO, UsuarioSimulado } from './dados';
import { exigirOutraDirecao } from './equipe';
import { usuarioValido } from '../app/shared/formularios';
import { emailValido, exigirValido, Falha } from './falha';

const DIA = 86_400_000;
/** Longe dos números da equipe, para nunca coincidir com uma pessoa. */
export const PRIMEIRA_TV = 100_001;

export function trocaPendente(b: Banco, u: UsuarioSimulado): 'PROVISORIA' | 'VENCIDA' | null {
  if (u.provisoria) return 'PROVISORIA';
  if (u.cargo === 'PAINEL') return null;
  const validade = b.configuracao.seguranca.senhaValidade;
  return validade && Date.now() - Date.parse(u.senhaDesde) >= validade * DIA ? 'VENCIDA' : null;
}

export function definirSenha(u: UsuarioSimulado, senha: string, provisoria: boolean): void {
  // A provisória não conta: ninguém a escolheu.
  if (!u.provisoria && u.senha) u.senhasAnteriores.push(u.senha);
  Object.assign(u, { senha, provisoria, senhaDesde: new Date().toISOString() });
}

/** Sem letras e números que se confundem, porque a senha é ditada ou copiada à mão. */
function gerarSenha(): string {
  const letras = 'abcdefghjkmnpqrstuvwxyz23456789';
  const sorteio = crypto.getRandomValues(new Uint32Array(12));
  return [...sorteio]
    .map((n, i) => (i && i % 4 === 0 ? '-' : '') + letras[n % letras.length])
    .join('');
}

/** Guarda quem mudou o quê. Sem diferença, não registra nada. */
export function registrarMudanca(
  b: Banco,
  onde: string,
  u: UsuarioSimulado,
  mudancas: Mudanca[],
): void {
  if (mudancas.length)
    b.mudancas.push({ onde, em: new Date().toISOString(), por: u.nome, mudancas });
}
export const historicoDe = (b: Banco, onde: string) =>
  b.mudancas
    .filter((m) => m.onde === onde)
    .map(({ onde: _, ...m }) => m)
    .reverse();

const resumo = (b: Banco, x: UsuarioSimulado): UsuarioResumo => ({
  id: x.colaboradorId,
  nome: x.nome,
  foto: fotoDe(b, 'equipe', x.colaboradorId),
  email: x.email,
  usuario: x.usuario,
  cargo: x.cargo,
  situacao: !liberado(b, x) ? 'DESATIVADO' : bloqueada(x) ? 'BLOQUEADO' : 'ATIVO',
  provisoria: x.provisoria,
  ultimoAcesso: x.ultimoAcesso,
});
const completo = (b: Banco, x: UsuarioSimulado, u: UsuarioSimulado): Usuario => ({
  ...resumo(b, x),
  tipo: b.equipe.find((c) => c.id === x.colaboradorId)?.tipo ?? null,
  proprio: x === u,
  doisFatores: !!x.doisFatores?.ativo,
  movimentos: x.movimentos,
});

function conferirAcesso(
  b: Banco,
  d: DadosAcesso,
  atual: UsuarioSimulado | null,
  cargos: Cargo[] = CARGOS_DE_ACESSO,
): Pick<DadosAcesso, 'email' | 'usuario'> {
  const email = d.email.trim().toLowerCase();
  const usuario = d.usuario.trim().toLowerCase();
  exigirValido(
    (email || usuario) &&
      (!email || (d.cargo !== 'PAINEL' && emailValido(email))) &&
      (!usuario || usuarioValido(usuario)) &&
      cargos.includes(d.cargo),
  );
  const outros = b.usuarios.filter((x) => x !== atual);
  if (email && outros.some((x) => x.email === email)) throw new Falha(409, 'email_em_uso');
  if (usuario && outros.some((x) => x.usuario === usuario)) throw new Falha(409, 'usuario_em_uso');
  return { email, usuario };
}
/** Quem dá aula chega às turmas dele pela ficha: o cargo depende do cadastro de professor. */
function conferirCargo(b: Banco, colaboradorId: number, cargo: DadosAcesso['cargo']): void {
  const pessoa = b.equipe.find((c) => c.id === colaboradorId)!;
  if (daAula(cargo) && pessoa.tipo !== 'professores') throw new Falha(409, 'cargo_exige_professor');
}

function semAcesso(b: Banco): PessoaSemAcesso[] {
  const cargos: readonly string[] = CARGOS_EDITAVEIS;
  return b.equipe
    .filter((c) => c.ativo && !b.usuarios.some((x) => x.colaboradorId === c.id))
    .map((c) => ({
      id: c.id,
      nome: c.nome,
      codigo: c.codigo,
      email: c.email,
      // Direção nunca é sugerida: quem cria o acesso escolhe de propósito.
      cargo:
        c.tipo === 'professores'
          ? 'PROFESSOR'
          : cargos.includes(c.cargo)
            ? (c.cargo as CargoEditavel)
            : null,
    }));
}

function permissoesDoCargo(b: Banco, cargo: CargoEditavel): PermissoesCargo {
  return {
    ...b.cargos[cargo],
    cargo,
    padrao: CARGOS_PADRAO[cargo],
    pessoas: b.usuarios.filter((x) => x.cargo === cargo && liberado(b, x)).length,
    historico: historicoDe(b, `cargo:${cargo}`),
  };
}

function gravarPermissoes(b: Banco, cargo: CargoEditavel, r: RegraCargo, u: UsuarioSimulado): void {
  exigirValido(['TODOS', 'PROPRIAS_TURMAS'].includes(r.alcance));
  const nova: RegraCargo = { alcance: r.alcance, permissoes: [...new Set(r.permissoes)] };
  for (const codigo of nova.permissoes) {
    const p = PERMISSOES.find((x) => x.codigo === codigo);
    exigirValido(p);
    if (p.somente && !p.somente.includes(cargo)) throw new Falha(403, 'permissao_exclusiva');
    exigirValido(cabe(p, cargo, nova));
  }
  const antes = b.cargos[cargo];
  const mudancas: Mudanca[] = PERMISSOES.filter(
    (p) => antes.permissoes.includes(p.codigo) !== nova.permissoes.includes(p.codigo),
  ).map((p) => ({
    campo: `permissoes.${p.codigo}`,
    de: antes.permissoes.includes(p.codigo),
    para: nova.permissoes.includes(p.codigo),
  }));
  if (antes.alcance !== nova.alcance)
    mudancas.unshift({
      campo: 'permissoes.todas_turmas',
      de: antes.alcance === 'TODOS',
      para: nova.alcance === 'TODOS',
    });
  registrarMudanca(b, `cargo:${cargo}`, u, mudancas);
  b.cargos[cargo] = nova;
  if (mudancas.length)
    avisar(
      b,
      comPermissao('usuarios:ver'),
      {
        tipo: 'REGISTRO',
        texto: 'PERMISSOES',
        dados: { por: u.nome, cargo },
        rota: `/usuarios/permissoes/${cargo}`,
      },
      u,
    );
}

/** Devolve `undefined` quando a chamada não é deste módulo. */
export function rotasUsuarios(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const permissoes = /^\/api\/permissoes\/(\w+)$/.exec(url);
  const rota =
    /^\/api\/usuarios(?:\/(\d+|disponiveis|tv)(?:\/(desbloqueio|senha|situacao|dois-fatores\/desligar))?)?$/.exec(
      url,
    );
  if (!permissoes && !rota) return undefined;
  exigir('usuarios:ver');

  if (permissoes) {
    const cargo = permissoes[1] as CargoEditavel;
    if (!CARGOS_EDITAVEIS.includes(cargo)) throw new Falha(404, 'nao_encontrado');
    if (metodo === 'PUT') gravarPermissoes(b, cargo, corpo as RegraCargo, u);
    else if (metodo !== 'GET') return undefined;
    return permissoesDoCargo(b, cargo);
  }

  const [, id, acao] = rota!;
  const anotar = (x: UsuarioSimulado, tipo: string, dados: Record<string, string> = {}) =>
    x.movimentos.push({ tipo, dados, em: new Date().toISOString(), por: u.nome });

  if (id === 'disponiveis') return metodo === 'GET' ? semAcesso(b) : undefined;
  /** Acesso novo, no molde do primeiro, com a senha que aparece uma vez só. */
  const criar = (
    d: Pick<UsuarioSimulado, 'colaboradorId' | 'nome' | 'email' | 'usuario' | 'cargo'>,
  ) => {
    const senha = gerarSenha();
    const novo: UsuarioSimulado = {
      ...structuredClone(b.usuarios[0]),
      ...d,
      senha: '',
      ativo: true,
      bloqueado: false,
      bloqueadoAte: undefined,
      tentativas: 0,
      senhasAnteriores: [],
      ultimoAcesso: null,
      movimentos: [],
      preferencias: PREFERENCIAS_PADRAO,
      painel: undefined,
      avisosDesligados: undefined,
      doisFatores: undefined,
    };
    // A da TV já é sorteada e fica guardada com a direção: ninguém a trocaria na recepção.
    definirSenha(novo, senha, d.cargo !== 'PAINEL');
    anotar(novo, 'ACESSO_CRIADO', { cargo: d.cargo });
    b.usuarios.push(novo);
    return { usuario: completo(b, novo, u), senha } satisfies ComSenha;
  };
  const confirmar = () => conferirSenha(b, u, (corpo as { senha?: string } | null)?.senha);
  const soAdministrador = () => {
    if (u.cargo !== 'ADMINISTRADOR') throw new Falha(403, 'so_administrador');
  };
  /** Enquanto não há nenhum em uso, a direção escolhe o primeiro. */
  const nomear = (cargo: Cargo) => {
    const em = b.usuarios.some((y) => y.cargo === 'ADMINISTRADOR' && liberado(b, y));
    if (cargo === 'ADMINISTRADOR' && em) soAdministrador();
  };
  if (id === 'tv') {
    if (metodo !== 'POST' || acao) return undefined;
    confirmar();
    const d = corpo as { nome: string; usuario: string };
    const nome = d.nome.trim();
    exigirValido(nome && nome.length <= 60);
    const login = conferirAcesso(b, { email: '', usuario: d.usuario, cargo: 'PAINEL' }, null, [
      'PAINEL',
    ]);
    const colaboradorId = Math.max(PRIMEIRA_TV - 1, ...b.usuarios.map((x) => x.colaboradorId)) + 1;
    return criar({ colaboradorId, nome, ...login, cargo: 'PAINEL' });
  }
  if (!id) {
    if (metodo === 'GET') return b.usuarios.map((x) => resumo(b, x));
    if (metodo !== 'POST') return undefined;
    confirmar();
    const d = corpo as DadosAcesso & { colaboradorId: number };
    nomear(d.cargo);
    const pessoa = semAcesso(b).find((p) => p.id === d.colaboradorId);
    exigirValido(pessoa);
    const login = conferirAcesso(b, d, null);
    conferirCargo(b, pessoa.id, d.cargo);
    return criar({ colaboradorId: pessoa.id, nome: pessoa.nome, ...login, cargo: d.cargo });
  }

  const x = b.usuarios.find((y) => y.colaboradorId === Number(id));
  if (!x) throw new Falha(404, 'nao_encontrado');
  const proprio = () => {
    if (x === u) throw new Falha(409, 'proprio_acesso');
  };
  const proteger = () => {
    if (x.cargo === 'ADMINISTRADOR') soAdministrador();
  };
  const chamada = `${metodo} ${acao ?? ''}`.trim();
  if (chamada === 'GET') return completo(b, x, u);
  if (chamada === 'PUT') {
    const d = corpo as DadosAcesso & { senha?: string };
    if (d.senha !== undefined) confirmar();
    proteger();
    // A conta da TV não vira conta de pessoa, nem o contrário.
    const login = conferirAcesso(b, d, x, x.cargo === 'PAINEL' ? ['PAINEL'] : undefined);
    if (d.cargo !== x.cargo) {
      proprio();
      if (d.senha === undefined) throw new Falha(400, 'confirme_senha');
      nomear(d.cargo);
      conferirCargo(b, x.colaboradorId, d.cargo);
      exigirOutraDirecao(b, x);
      anotar(x, 'ACESSO_CARGO', { cargo: d.cargo });
      x.cargo = d.cargo;
      // O dashboard guardado era o do cargo antigo.
      x.painel = undefined;
      encerrarSessoes(b, x);
    }
    const daSessao = b.sessao === identificacao(x);
    for (const [campo, tipo] of [
      ['email', 'ACESSO_EMAIL'],
      ['usuario', 'ACESSO_USUARIO'],
    ] as const) {
      if (login[campo] === x[campo]) continue;
      anotar(x, tipo, { de: x[campo] || '–', para: login[campo] || '–' });
      x[campo] = login[campo];
    }
    if (daSessao) b.sessao = identificacao(x);
    return completo(b, x, u);
  }
  if (chamada === 'POST desbloqueio') {
    if (!bloqueada(x)) throw new Falha(409, 'conta_nao_bloqueada');
    desbloquear(b, x);
    anotar(x, 'ACESSO_DESBLOQUEIO');
    return completo(b, x, u);
  }
  if (chamada === 'POST dois-fatores/desligar') {
    confirmar();
    // A própria pessoa desliga em Minha conta.
    proprio();
    proteger();
    desligarDoisFatores(b, x);
    encerrarSessoes(b, x);
    anotar(x, 'ACESSO_DOIS_FATORES');
    return completo(b, x, u);
  }
  if (chamada === 'POST senha') {
    confirmar();
    proprio();
    proteger();
    const senha = gerarSenha();
    definirSenha(x, senha, x.cargo !== 'PAINEL');
    encerrarSessoes(b, x);
    desbloquear(b, x);
    anotar(x, 'ACESSO_SENHA');
    return { usuario: completo(b, x, u), senha } satisfies ComSenha;
  }
  if (chamada === 'PUT situacao') {
    proprio();
    const { ativo } = corpo as { ativo: boolean };
    exigirValido(typeof ativo === 'boolean');
    if (!ativo) exigirOutraDirecao(b, x);
    else if (!liberado(b, { ...x, ativo: true })) throw new Falha(409, 'pessoa_desligada');
    if (x.ativo !== ativo) anotar(x, ativo ? 'ACESSO_REATIVADO' : 'ACESSO_DESATIVADO');
    x.ativo = ativo;
    if (!ativo) encerrarSessoes(b, x);
    return completo(b, x, u);
  }
  return undefined;
}
