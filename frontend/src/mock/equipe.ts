import { acessoTotal, identificacao } from '../app/features/usuarios/modelos';
import { bloqueada } from './acessos';
import { fotoDe } from './fotos';
import {
  Ausencia,
  CARGOS,
  DadosColaborador,
  TipoEquipe,
  TIPOS_AUSENCIA,
} from '../app/features/equipe/modelos';
import { cpfValido, dataValida, hojeIso, soDigitos } from '../app/shared/formatos';
import { Banco, ColaboradorGravado, UsuarioSimulado } from './dados';
import { avisar, comPermissao, liberado } from './avisar';
import { emailValido, exigirValido, Falha } from './falha';
import { turmasDoProfessor } from './turmas';

function gravar(
  b: Banco,
  tipo: TipoEquipe,
  enviado: DadosColaborador,
  atual: ColaboradorGravado | null,
  por: string,
): ColaboradorGravado {
  const d: DadosColaborador = {
    ...enviado,
    nome: enviado.nome.trim(),
    setor: enviado.setor.trim(),
    email: enviado.email.trim(),
    cpf: soDigitos(enviado.cpf),
    telefone: soDigitos(enviado.telefone),
    endereco: { ...enviado.endereco, cep: soDigitos(enviado.endereco.cep) },
  };
  exigirValido(
    d.nome &&
      dataValida(d.admissao) &&
      emailValido(d.email) &&
      (!d.cpf || cpfValido(d.cpf)) &&
      (!d.telefone || [10, 11].includes(d.telefone.length)) &&
      (!d.nascimento || (dataValida(d.nascimento) && d.nascimento <= hojeIso())) &&
      (!d.desligamento || (dataValida(d.desligamento) && d.desligamento >= d.admissao)),
  );
  if (tipo === 'funcionarios') exigirValido((CARGOS as readonly string[]).includes(d.cargo));
  else {
    exigirValido(d.idiomas.length && d.idiomas.every((i) => b.idiomas.some((x) => x.nome === i)));
    exigirValido(
      d.disponibilidade.every((x) => x.dia >= 1 && x.dia <= 6 && x.inicio && x.fim > x.inicio),
    );
    const sobrepoe = d.disponibilidade.some((x, i) =>
      d.disponibilidade.some(
        (y, j) => i < j && x.dia === y.dia && x.inicio < y.fim && y.inicio < x.fim,
      ),
    );
    if (sobrepoe) throw new Falha(409, 'disponibilidade_sobreposta');
  }
  const igual = d.cpf && b.equipe.find((c) => c !== atual && c.cpf === d.cpf);
  // Direção que também dá aula tem os dois cadastros; dentro do mesmo tipo, não se repete.
  if (igual && igual.tipo === tipo)
    throw new Falha(409, 'cpf_repetido', { codigo: igual.codigo, nome: igual.nome });

  const mover = (c: ColaboradorGravado, t: string, dados: Record<string, string> = {}) =>
    c.movimentos.push({ tipo: t, dados, em: new Date().toISOString(), por });
  if (!atual) {
    const prefixo = tipo === 'professores' ? 'PROF' : 'FUN';
    const n =
      Math.max(
        0,
        ...b.equipe.filter((c) => c.tipo === tipo).map((c) => Number(soDigitos(c.codigo))),
      ) + 1;
    const novo: ColaboradorGravado = {
      ...d,
      tipo,
      id: Math.max(0, ...b.equipe.map((c) => c.id)) + 1,
      codigo: prefixo + String(n).padStart(3, '0'),
      ausencias: [],
      movimentos: [],
    };
    mover(novo, 'CADASTRO');
    b.equipe.push(novo);
    return novo;
  }
  if (tipo === 'professores') {
    const presas = b.turmas.filter(
      (t) =>
        t.situacao === 'ATIVA' &&
        t.professorId === atual.id &&
        (!d.ativo || !d.idiomas.includes(t.idioma)),
    );
    if (presas.length)
      throw new Falha(409, 'professor_com_turmas', {
        turmas: presas.map((t) => t.nome).join(', '),
      });
    // Sair com substituição marcada deixaria a aula sem ninguém.
    const substitui = b.turmas.filter(
      (t) =>
        t.situacao === 'ATIVA' &&
        t.substituicoes.some((s) => s.substitutoId === atual.id && s.fim >= hojeIso()),
    );
    if (atual.ativo && !d.ativo && substitui.length)
      throw new Falha(409, 'professor_com_substituicoes', {
        turmas: substitui.map((t) => t.nome).join(', '),
      });
  }
  const conta = b.usuarios.find((x) => x.colaboradorId === atual.id);
  if (conta && !d.ativo && atual.ativo) {
    if (identificacao(conta) === b.sessao) throw new Falha(409, 'proprio_acesso');
    exigirOutraDirecao(b, conta);
  }
  if (conta) conta.nome = d.nome;
  const antes = { ...atual };
  Object.assign(atual, d);
  if (antes.cargo !== d.cargo) mover(atual, 'CARGO', { cargo: d.cargo });
  if (antes.setor !== d.setor)
    mover(atual, 'SETOR', { de: antes.setor || '–', para: d.setor || '–' });
  if (antes.ativo !== d.ativo) mover(atual, d.ativo ? 'ATIVACAO' : 'DESATIVACAO');
  if (antes.cargo === d.cargo && antes.setor === d.setor && antes.ativo === d.ativo)
    mover(atual, 'ALTERACAO');
  return atual;
}

/** Sempre resta alguém com acesso total que consiga entrar. */
export function exigirOutraDirecao(b: Banco, conta: UsuarioSimulado): void {
  const outra = b.usuarios.some(
    (x) => x !== conta && acessoTotal(x.cargo) && !bloqueada(x) && liberado(b, x),
  );
  if (acessoTotal(conta.cargo) && !outra) throw new Falha(409, 'ultima_direcao');
}

function registrarAusencia(
  b: Banco,
  c: ColaboradorGravado,
  a: Omit<Ausencia, 'id'>,
  u: UsuarioSimulado,
): void {
  exigirValido(
    TIPOS_AUSENCIA.includes(a.tipo) &&
      dataValida(a.inicio) &&
      dataValida(a.fim) &&
      a.fim >= a.inicio,
  );
  if (a.tipo === 'ATRASO')
    exigirValido(a.fim === a.inicio && a.minutos !== null && a.minutos > 0 && a.minutos <= 600);
  c.ausencias.push({
    ...a,
    id: Math.max(0, ...c.ausencias.map((x) => x.id)) + 1,
    minutos: a.tipo === 'ATRASO' ? a.minutos : null,
  });
  c.movimentos.push({
    tipo: `AUSENCIA_${a.tipo}`,
    dados: {},
    em: new Date().toISOString(),
    por: u.nome,
  });
  avisar(
    b,
    comPermissao('ausencias:registrar'),
    {
      tipo: 'REGISTRO',
      texto: a.inicio === a.fim ? 'AUSENCIA' : 'AUSENCIA_PERIODO',
      dados: { nome: c.nome, ausencia: a.tipo, data: a.inicio, ate: a.fim },
      rota: `/professores/${c.id}`,
    },
    u,
  );
}

function atender(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const rota = /^\/api\/(professores|funcionarios)(?:\/(\d+)(?:\/ausencias(?:\/(\d+))?)?)?$/.exec(
    url,
  );
  if (!rota) return undefined;
  const tipo = rota[1] as TipoEquipe;
  const deAusencia = url.includes('/ausencias');
  exigir(`${tipo}:ver`);
  if (!rota[2]) {
    if (metodo === 'GET') return b.equipe.filter((c) => c.tipo === tipo);
    exigir(`${tipo}:editar`);
    return metodo === 'POST' ? gravar(b, tipo, corpo as DadosColaborador, null, u.nome) : undefined;
  }
  const c = b.equipe.find((x) => x.tipo === tipo && x.id === Number(rota[2]));
  if (!c) throw new Falha(404, 'nao_encontrado');
  if (deAusencia && tipo === 'professores') {
    exigir('ausencias:registrar');
    if (metodo === 'POST' && !rota[3]) registrarAusencia(b, c, corpo as Omit<Ausencia, 'id'>, u);
    else if (metodo === 'DELETE' && c.ausencias.some((a) => a.id === Number(rota[3]))) {
      c.ausencias = c.ausencias.filter((a) => a.id !== Number(rota[3]));
      c.movimentos.push({
        tipo: 'AUSENCIA_REMOVIDA',
        dados: {},
        em: new Date().toISOString(),
        por: u.nome,
      });
    } else throw new Falha(404, 'nao_encontrado');
    return c;
  }
  if (deAusencia) return undefined;
  if (metodo === 'GET') return c;
  exigir(`${tipo}:editar`);
  return metodo === 'PUT' ? gravar(b, tipo, corpo as DadosColaborador, c, u.nome) : undefined;
}

export function rotasEquipe(...args: Parameters<typeof atender>): unknown {
  const completo = (c: ColaboradorGravado) => ({
    ...c,
    foto: fotoDe(args[0], 'equipe', c.id),
    turmas: turmasDoProfessor(args[0], c.id),
  });
  const r = atender(...args) as ColaboradorGravado | ColaboradorGravado[] | undefined;
  return Array.isArray(r) ? r.map(completo) : r && completo(r);
}
