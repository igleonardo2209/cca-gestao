import { Etapa } from '../app/features/ano-letivo/modelos';
import { lacunas } from '../app/features/materiais/modelos';
import { hojeIso } from '../app/shared/formatos';
import { Banco, permissoesDe, UsuarioSimulado } from './dados';
import { Falha } from './falha';
import type { TurmaGravada } from './turmas';

/** Perguntas sobre a turma que mais de um módulo faz. */
export const provasDe = (t: TurmaGravada): string[] =>
  lacunas(t.avaliacao?.unidades, t.avaliacao?.unidadesPorProva);

/** Até onde a turma já chegou: a última prova com nota ou com data que passou. Começa em 1. */
export function provaAtual(b: Banco, t: TurmaGravada): number {
  const hoje = hojeIso();
  const comecadas = new Set(
    b.avaliacoes
      .filter(
        (a) =>
          a.turmaId === t.id &&
          a.ciclo === t.ciclo &&
          ((a.data && a.data <= hoje) || b.notas.some((n) => n.avaliacaoId === a.id)),
      )
      .map((a) => a.prova),
  );
  return Math.max(1, ...provasDe(t).map((p, i) => (comecadas.has(p) ? i + 1 : 0)));
}

/** Primeira prova obrigatória do aluno. As anteriores são opcionais. */
export const desdeDe = (t: TurmaGravada, alunoId: number): number =>
  t.vinculos.filter((v) => v.alunoId === alunoId).at(-1)?.desde ?? 1;

/** Dia dentro de algum ano letivo cadastrado. */
export const diaLetivo = (b: Banco, data: string): boolean =>
  b.anos.some((a) => a.inicio <= data && a.fim >= data);

/**
 * A turma em cada livro, do primeiro ao atual. Notas, boletim e fechamento trabalham com um deles.
 * É só leitura, menos o `fechamento`, que é o mesmo objeto do banco.
 */
export const ciclosDe = (t: TurmaGravada): TurmaGravada[] => [
  ...t.anteriores.map((c): TurmaGravada => ({
    ...t,
    ...c,
    situacao: 'ENCERRADA' as const,
    passado: true,
  })),
  {
    ...t,
    vinculos: t.vinculos.filter(
      (v) => !v.fim || (v.saida !== 'REPROVACAO' && v.fim >= t.cicloInicio),
    ),
  },
];
/** O livro em que a turma estava no dia; sem data, o atual. */
export function cicloNaData(t: TurmaGravada, data: string | null): TurmaGravada {
  const ciclos = ciclosDe(t);
  const passado = data && t.anteriores.findIndex((c) => data <= c.cicloFim);
  return typeof passado === 'number' && passado >= 0 ? ciclos[passado] : ciclos.at(-1)!;
}
/** Endereço de um livro da turma: "3" é o atual e "3-1" o primeiro, depois que ela passou dele. */
export const chaveDe = (c: TurmaGravada): string => (c.passado ? `${c.id}-${c.ciclo}` : `${c.id}`);
export function porChave(turmas: TurmaGravada[], chave: string): TurmaGravada {
  const [id, ciclo] = chave.split('-').map(Number);
  const t = turmas.find((x) => x.id === id);
  const c = t && ciclosDe(t).find((x) => (ciclo ? x.passado && x.ciclo === ciclo : !x.passado));
  if (!c) throw new Falha(404, 'nao_encontrado');
  return c;
}

export const etapaDe = ({ fechamento: f }: TurmaGravada): Etapa =>
  f.confirmada ? 'CONFIRMADA' : f.revisada ? 'REVISADA' : f.finalizada ? 'FINALIZADA' : 'ABERTA';

export const emAberto = (t: TurmaGravada): boolean =>
  t.situacao === 'ATIVA' || t.fechamento.reaberta;

/** Por que as notas não podem mudar agora; `null` quando podem. */
export function travaDasNotas(b: Banco, t: TurmaGravada, u: UsuarioSimulado): Falha | null {
  if (!emAberto(t)) return new Falha(409, 'turma_encerrada');
  if (etapaDe(t) !== 'ABERTA') return new Falha(409, 'turma_finalizada');
  if (t.fechamento.reaberta && !('notas:reabrir' in permissoesDe(b, u)))
    return new Falha(403, 'sem_permissao');
  return null;
}
