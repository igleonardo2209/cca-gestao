import {
  DadosReposicao,
  FaltaARepor,
  MAX_FEITO,
  PainelReposicoes,
  Reposicao,
  SituacaoReposicao,
} from '../app/features/reposicoes/modelos';
import { dataValida, hojeIso, somarDias } from '../app/shared/formatos';
import { proximoId } from './acessos';
import { avisar, pessoas, retirarAvisos } from './avisar';
import { diaSemAula } from './calendario';
import { Banco, permissoesDe, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { fotoDe } from './fotos';
import { AulaGravada, aulasNoDia, substituicaoEm } from './frequencia';
import { TurmaGravada, turmasVisiveis } from './turmas';

export interface ReposicaoGravada extends DadosReposicao {
  id: number;
  alunoId: number;
  turmaId: number;
  dataFalta: string;
  situacao: SituacaoReposicao;
  feito: string;
  por: string;
  em: string;
}

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const chave = (r: ReposicaoGravada) => `reposicao:${r.id}`;
const daFalta = (b: Banco, f: Pick<ReposicaoGravada, 'alunoId' | 'turmaId' | 'dataFalta'>) =>
  b.reposicoes.filter(
    (r) => r.alunoId === f.alunoId && r.turmaId === f.turmaId && r.dataFalta === f.dataFalta,
  );
const emTurma = (t: TurmaGravada, alunoId: number) =>
  t.situacao === 'ATIVA' && t.vinculos.some((v) => v.alunoId === alunoId && !v.fim);

function falta(b: Banco, alunoId: number, turmaId: number, dataFalta: string) {
  const t = b.turmas.find((x) => x.id === turmaId)!;
  return {
    alunoId,
    aluno: b.alunos.find((a) => a.id === alunoId)!.nome,
    foto: fotoDe(b, 'alunos', alunoId),
    turmaId,
    turma: t.nome,
    idioma: t.idioma,
    dataFalta,
    perdeu: b.aulas.find((a) => a.turmaId === turmaId && a.data === dataFalta)?.conteudo ?? '',
  };
}

/** Faltas do ano ou do livro atual, de quem segue estudando o idioma, sem reposição marcada nem feita. */
function faltasARepor(b: Banco, turmas: TurmaGravada[]): FaltaARepor[] {
  const ano = `${new Date().getFullYear()}-01-01`;
  return b.aulas
    .flatMap((a) => {
      const t = turmas.find((x) => x.id === a.turmaId);
      if (!t || (a.data < ano && a.ciclo !== t.ciclo)) return [];
      return a.presencas
        .filter(
          (p) =>
            p.situacao !== 'PRESENTE' &&
            b.turmas.some((x) => x.idioma === t.idioma && emTurma(x, p.alunoId)) &&
            daFalta(b, { alunoId: p.alunoId, turmaId: t.id, dataFalta: a.data }).every(
              (r) => r.situacao === 'FALTOU',
            ),
        )
        .map((p) => ({ ...falta(b, p.alunoId, t.id, a.data), situacao: p.situacao }));
    })
    .sort(
      (x, y) => y.dataFalta.localeCompare(x.dataFalta) || x.aluno.localeCompare(y.aluno, 'pt-BR'),
    );
}

export function lerReposicao(b: Banco, r: ReposicaoGravada, u: UsuarioSimulado): Reposicao {
  const podeMarcar = 'reposicoes:marcar' in permissoesDe(b, u);
  return {
    ...falta(b, r.alunoId, r.turmaId, r.dataFalta),
    id: r.id,
    professorId: r.professorId,
    professor: b.equipe.find((c) => c.id === r.professorId)!.nome,
    data: r.data,
    inicio: r.inicio,
    fim: r.fim,
    situacao: r.situacao,
    feito: r.feito,
    podeMudar:
      podeMarcar &&
      r.situacao === 'MARCADA' &&
      turmasVisiveis(b, u).some((t) => t.id === r.turmaId),
    podeConfirmar: confirma(b, r, u) && r.data <= hojeIso(),
  };
}
const confirma = (b: Banco, r: ReposicaoGravada, u: UsuarioSimulado) =>
  r.professorId === u.colaboradorId || 'chamada:aprovar' in permissoesDe(b, u);

/** As marcadas com o professor, para a página inicial dele. */
export const reposicoesCom = (b: Banco, u: UsuarioSimulado): Reposicao[] =>
  b.reposicoes
    .filter((r) => r.situacao === 'MARCADA' && r.professorId === u.colaboradorId)
    .sort((x, y) => (x.data + x.inicio).localeCompare(y.data + y.inicio))
    .map((r) => lerReposicao(b, r, u));

/** Quem o usuário pode escolher: a escola toda ou, para o professor, só ele mesmo. */
function professores(b: Banco, u: UsuarioSimulado): PainelReposicoes['professores'] {
  const alcance = permissoesDe(b, u)['reposicoes:marcar'];
  return b.equipe
    .filter(
      (c) =>
        alcance &&
        c.tipo === 'professores' &&
        c.ativo &&
        (alcance === 'TODOS' || c.id === u.colaboradorId),
    )
    .map(({ id, nome, idiomas }) => ({ id, nome, idiomas }))
    .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
}

function painel(b: Banco, u: UsuarioSimulado, alunoId: number | null): PainelReposicoes {
  const turmas = turmasVisiveis(b, u);
  const doAluno = (x: { alunoId: number }) => !alunoId || x.alunoId === alunoId;
  const lista = b.reposicoes
    .filter(
      (r) =>
        doAluno(r) && (r.professorId === u.colaboradorId || turmas.some((t) => t.id === r.turmaId)),
    )
    .map((r) => lerReposicao(b, r, u))
    .sort((x, y) => (x.data + x.inicio).localeCompare(y.data + y.inicio));
  return {
    podeMarcar: 'reposicoes:marcar' in permissoesDe(b, u),
    professores: professores(b, u),
    faltas: faltasARepor(b, turmas).filter(doAluno),
    marcadas: lista.filter((r) => r.situacao === 'MARCADA'),
    passadas: lista.filter((r) => r.situacao !== 'MARCADA').reverse(),
  };
}

type Alvo = Pick<ReposicaoGravada, 'alunoId' | 'turmaId' | 'dataFalta'>;
/** Ninguém pode estar em dois lugares. Vários alunos podem repor juntos, no mesmo horário. */
function conferir(
  b: Banco,
  f: Alvo,
  e: DadosReposicao,
  u: UsuarioSimulado,
  atual?: ReposicaoGravada,
): DadosReposicao {
  const { professorId, data, inicio, fim } = e;
  exigirValido(
    dataValida(data) &&
      data >= f.dataFalta &&
      data <= somarDias(hojeIso(), 365) &&
      HORA.test(inicio) &&
      HORA.test(fim) &&
      fim > inicio,
  );
  const { idioma } = b.turmas.find((t) => t.id === f.turmaId)!;
  // Ao remarcar, quem já ia dar a aula pode continuar, mesmo fora do alcance de quem remarca.
  exigirValido(
    atual?.professorId === professorId ||
      professores(b, u).some((p) => p.id === professorId && p.idiomas.includes(idioma)),
  );
  const cruza = (x: { inicio: string; fim: string }) => x.inicio < fim && inicio < x.fim;
  const noDia = b.turmas.filter(
    (t) => t.situacao === 'ATIVA' && aulasNoDia(t, data).some(cruza) && !diaSemAula(b, t, data),
  );
  const quemDa = (t: TurmaGravada) => substituicaoEm(t, data)?.substitutoId ?? t.professorId;
  const outras = b.reposicoes.filter(
    (r) => r !== atual && r.situacao !== 'FALTOU' && r.data === data && cruza(r),
  );
  if (
    noDia.some((t) => quemDa(t) === professorId) ||
    outras.some((r) => r.professorId === professorId && (r.inicio !== inicio || r.fim !== fim))
  )
    throw new Falha(409, 'reposicao_professor_ocupado');
  const professor = b.equipe.find((c) => c.id === professorId)!;
  if (professor.ausencias.some((a) => a.tipo !== 'ATRASO' && a.inicio <= data && a.fim >= data))
    throw new Falha(409, 'reposicao_professor_ausente');
  if (noDia.some((t) => emTurma(t, f.alunoId)) || outras.some((r) => r.alunoId === f.alunoId))
    throw new Falha(409, 'reposicao_aluno_ocupado');
  return { professorId, data, inicio, fim };
}

function avisarProfessor(b: Banco, r: ReposicaoGravada, u: UsuarioSimulado): void {
  retirarAvisos(b, chave(r));
  avisar(
    b,
    pessoas(r.professorId),
    {
      tipo: 'HORARIO',
      texto: 'REPOSICAO',
      dados: {
        aluno: b.alunos.find((a) => a.id === r.alunoId)!.nome,
        data: r.data,
        hora: r.inicio,
      },
      rota: '/frequencia/reposicoes',
      chaves: [chave(r)],
    },
    u,
  );
}

function marcar(b: Banco, e: Alvo & DadosReposicao, u: UsuarioSimulado): void {
  const alvo = { alunoId: e.alunoId, turmaId: e.turmaId, dataFalta: e.dataFalta };
  const igual = (f: Alvo) =>
    f.alunoId === e.alunoId && f.turmaId === e.turmaId && f.dataFalta === e.dataFalta;
  if (!faltasARepor(b, turmasVisiveis(b, u)).some(igual))
    throw new Falha(409, 'reposicao_sem_falta');
  const r: ReposicaoGravada = {
    id: proximoId(b.reposicoes),
    ...alvo,
    ...conferir(b, alvo, e, u),
    situacao: 'MARCADA',
    feito: '',
    por: u.nome,
    em: new Date().toISOString(),
  };
  b.reposicoes.push(r);
  avisarProfessor(b, r, u);
}

function confirmar(b: Banco, r: ReposicaoGravada, veio: unknown, texto: unknown): void {
  if (r.data > hojeIso()) throw new Falha(409, 'reposicao_futura');
  const feito = String(texto ?? '').trim();
  exigirValido(typeof veio === 'boolean' && feito.length <= MAX_FEITO);
  // Corrigir um "não veio" depois de marcar outra deixaria a mesma falta reposta duas vezes.
  if (veio && daFalta(b, r).some((x) => x !== r && x.situacao !== 'FALTOU'))
    throw new Falha(409, 'reposicao_repetida');
  Object.assign(r, { situacao: veio ? 'FEITA' : 'FALTOU', feito: veio ? feito : '' });
  retirarAvisos(b, chave(r));
}

/**
 * A falta deixa de existir, por correção ou porque a aula foi excluída. Reposição já feita impede:
 * primeiro se corrige a reposição. As outras saem junto.
 */
export function soltarReposicoes(b: Banco, a: AulaGravada, alunos: number[]): void {
  const suas = alunos.flatMap((alunoId) =>
    daFalta(b, { alunoId, turmaId: a.turmaId, dataFalta: a.data }),
  );
  if (suas.some((r) => r.situacao === 'FEITA')) throw new Falha(409, 'falta_reposta');
  suas.forEach((r) => retirarAvisos(b, chave(r)));
  b.reposicoes = b.reposicoes.filter((r) => !suas.includes(r));
}

export function rotasReposicoes(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const [caminho, busca] = url.split('?');
  const rota = /^\/api\/reposicoes(?:\/(\d+)(?:\/(resultado))?)?$/.exec(caminho);
  if (!rota) return undefined;
  exigir('frequencia:ver');
  const aluno = Number(new URLSearchParams(busca).get('aluno')) || null;
  const [, id, resultado] = rota;
  if (!id) {
    if (metodo === 'POST') {
      exigir('reposicoes:marcar');
      marcar(b, corpo as Alvo & DadosReposicao, u);
    } else if (metodo !== 'GET') return undefined;
    return painel(b, u, aluno);
  }

  const turmas = turmasVisiveis(b, u);
  const r = b.reposicoes.find((x) => x.id === Number(id));
  const daTurma = !!r && turmas.some((t) => t.id === r.turmaId);
  if (!r || (!daTurma && r.professorId !== u.colaboradorId)) throw new Falha(404, 'nao_encontrado');
  if (resultado) {
    if (metodo !== 'PUT') return undefined;
    if (!confirma(b, r, u)) throw new Falha(403, 'sem_permissao');
    const { veio, feito } = corpo as { veio: boolean; feito: string };
    confirmar(b, r, veio, feito);
    return painel(b, u, aluno);
  }
  if (metodo !== 'PUT' && metodo !== 'DELETE') return undefined;
  exigir('reposicoes:marcar');
  if (!daTurma) throw new Falha(403, 'sem_permissao');
  if (r.situacao !== 'MARCADA') throw new Falha(409, 'reposicao_confirmada');
  if (metodo === 'DELETE') {
    retirarAvisos(b, chave(r));
    b.reposicoes = b.reposicoes.filter((x) => x !== r);
  } else {
    Object.assign(r, conferir(b, r, corpo as DadosReposicao, u, r));
    avisarProfessor(b, r, u);
  }
  return painel(b, u, aluno);
}
