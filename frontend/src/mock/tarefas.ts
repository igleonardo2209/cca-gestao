import {
  ENTREGAS,
  EntregaEnviada,
  ResumoTarefas,
  TarefaAnterior,
} from '../app/features/frequencia/tarefas';
import { hojeIso } from '../app/shared/formatos';
import type { Banco } from './dados';
import { exigirValido, Falha } from './falha';
import { fotoDe } from './fotos';
import type { AulaGravada } from './frequencia';
import type { TurmaGravada } from './turmas';

/** A última aula dada antes do dia. Só ela: tarefa mais antiga já teve a sua vez. */
function anterior(b: Banco, turmaId: number, data: string): AulaGravada | null {
  const a = b.aulas
    .filter((x) => x.turmaId === turmaId && x.data < data)
    .reduce<AulaGravada | null>((u, x) => (!u || x.data > u.data ? x : u), null);
  return a?.tarefa ? a : null;
}

export function tarefaAnterior(
  b: Banco,
  turmaId: number,
  data: string,
  alunos: number[],
  podeRegistrar: boolean,
): TarefaAnterior | null {
  const a = anterior(b, turmaId, data);
  if (!a) return null;
  const aula = b.aulas.find((x) => x.turmaId === turmaId && x.data === data);
  return {
    data: a.data,
    texto: a.tarefa,
    podeConferir: podeRegistrar && data <= hojeIso(),
    alunos: alunos
      .map((id) => ({
        id,
        foto: fotoDe(b, 'alunos', id),
        nome: b.alunos.find((x) => x.id === id)!.nome,
        situacao: a.entregas.find((e) => e.alunoId === id)?.situacao ?? null,
        faltou: aula?.presencas.some((p) => p.alunoId === id && p.situacao !== 'PRESENTE') ?? false,
      }))
      .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR')),
  };
}

export function conferirTarefa(
  b: Banco,
  turmaId: number,
  data: string,
  alunos: number[],
  e: { origem: string; entregas: EntregaEnviada[] },
): void {
  if (data > hojeIso()) throw new Falha(409, 'aula_futura');
  const a = anterior(b, turmaId, data);
  // Outra aula pode ter entrado no meio enquanto a tela estava aberta.
  if (!a || a.data !== e.origem) throw new Falha(409, 'tarefa_desatualizada');
  exigirValido(
    Array.isArray(e.entregas) &&
      new Set(e.entregas.map((x) => x.alunoId)).size === e.entregas.length &&
      e.entregas.every((x) => alunos.includes(x.alunoId) && ENTREGAS.includes(x.situacao)),
  );
  a.entregas = [
    // Quem já saiu da turma mantém o que foi conferido.
    ...a.entregas.filter((x) => !alunos.includes(x.alunoId)),
    ...e.entregas.map(({ alunoId, situacao }) => ({ alunoId, situacao })),
  ];
}

/** Tarefas conferidas do aluno no livro; `null` quando ainda não houve nenhuma. */
export function resumoTarefas(
  b: Banco,
  livros: TurmaGravada[],
  alunoId: number,
): ResumoTarefas | null {
  const s = b.aulas
    .filter((a) => a.tarefa && livros.some((t) => t.id === a.turmaId && t.ciclo === a.ciclo))
    .flatMap((a) => a.entregas.filter((x) => x.alunoId === alunoId).map((x) => x.situacao));
  if (!s.length) return null;
  const [feitas, parte, naoFeitas] = ENTREGAS.map((x) => s.filter((y) => y === x).length);
  return { feitas, parte, naoFeitas };
}
