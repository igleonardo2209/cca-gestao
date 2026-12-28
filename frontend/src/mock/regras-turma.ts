import { Etapa } from '../app/features/ano-letivo/modelos';
import { lacunas } from '../app/features/materiais/modelos';
import { hojeIso } from '../app/shared/formatos';
import { Banco, PERMISSOES, UsuarioSimulado } from './dados';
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
          ((a.data && a.data <= hoje) || b.notas.some((n) => n.avaliacaoId === a.id)),
      )
      .map((a) => a.prova),
  );
  return Math.max(1, ...provasDe(t).map((p, i) => (comecadas.has(p) ? i + 1 : 0)));
}

/** Primeira prova obrigatória do aluno. As anteriores são opcionais. */
export const desdeDe = (t: TurmaGravada, alunoId: number): number =>
  t.vinculos.filter((v) => v.alunoId === alunoId).at(-1)?.desde ?? 1;

export const dentroDoAno = (b: Banco, ano: number, data: string): boolean =>
  b.anos.some((a) => a.ano === ano && a.inicio <= data && a.fim >= data);

export const etapaDe = ({ fechamento: f }: TurmaGravada): Etapa =>
  f.confirmada ? 'CONFIRMADA' : f.revisada ? 'REVISADA' : f.finalizada ? 'FINALIZADA' : 'ABERTA';

export const emAberto = (t: TurmaGravada): boolean =>
  t.situacao === 'ATIVA' || t.fechamento.reaberta;

/** Por que as notas não podem mudar agora; `null` quando podem. */
export function travaDasNotas(t: TurmaGravada, u: UsuarioSimulado): Falha | null {
  if (!emAberto(t)) return new Falha(409, 'turma_encerrada');
  if (etapaDe(t) !== 'ABERTA') return new Falha(409, 'turma_finalizada');
  if (t.fechamento.reaberta && !('notas:reabrir' in PERMISSOES[u.cargo]))
    return new Falha(403, 'sem_permissao');
  return null;
}
