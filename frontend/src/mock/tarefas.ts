import {
  Entrega,
  ENTREGAS,
  EntregaEnviada,
  ResumoTarefas,
  TarefaAnterior,
  TarefasDaTurma,
  temTarefa,
} from '../app/features/frequencia/tarefas';
import { Paginas } from '../app/features/andamento/modelos';
import { hojeIso } from '../app/shared/formatos';
import type { Banco, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { fotoDe } from './fotos';
import type { AulaGravada } from './frequencia';
import { alunosDe, tarefasNoLivro } from './notas';
import { cicloNaData, ciclosDe, travaDasNotas } from './regras-turma';
import type { TurmaGravada } from './turmas';

/** A última aula dada antes do dia. Só ela: tarefa mais antiga já teve a sua vez. */
function anterior(b: Banco, turmaId: number, data: string): AulaGravada | null {
  const a = b.aulas
    .filter((x) => x.turmaId === turmaId && x.data < data)
    .reduce<AulaGravada | null>((u, x) => (!u || x.data > u.data ? x : u), null);
  return a && temTarefa(a) ? a : null;
}

/** A tarefa que conta na nota de um livro já fechado não muda mais: mudaria o boletim. */
export function travaDaTarefa(
  b: Banco,
  t: TurmaGravada,
  a: AulaGravada,
  u: UsuarioSimulado,
): Falha | null {
  const livro = ciclosDe(t).find((x) => x.ciclo === a.ciclo);
  const conta = a.tarefaUnidade !== null && livro?.avaliacao?.criterios.some((c) => c.tarefas);
  return conta && travaDasNotas(b, livro!, u) ? new Falha(409, 'tarefa_livro_fechado') : null;
}

export function tarefaAnterior(
  b: Banco,
  t: TurmaGravada,
  data: string,
  alunos: number[],
  podeRegistrar: boolean,
  u: UsuarioSimulado,
): TarefaAnterior | null {
  const a = anterior(b, t.id, data);
  if (!a) return null;
  const aula = b.aulas.find((x) => x.turmaId === t.id && x.data === data);
  return {
    data: a.data,
    texto: a.tarefa,
    paginas: a.tarefaPaginas,
    unidade: a.tarefaUnidade,
    podeConferir: podeRegistrar && data <= hojeIso() && !travaDaTarefa(b, t, a, u),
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
  t: TurmaGravada,
  data: string,
  alunos: number[],
  e: { origem: string; entregas: EntregaEnviada[] },
  u: UsuarioSimulado,
): void {
  if (data > hojeIso()) throw new Falha(409, 'aula_futura');
  const a = anterior(b, t.id, data);
  // Outra aula pode ter entrado no meio enquanto a tela estava aberta.
  if (!a || a.data !== e.origem) throw new Falha(409, 'tarefa_desatualizada');
  const trava = travaDaTarefa(b, t, a, u);
  if (trava) throw trava;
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

const contar = (s: Entrega[]): ResumoTarefas => {
  const [feitas, parte, naoFeitas] = ENTREGAS.map((x) => s.filter((y) => y === x).length);
  return { feitas, parte, naoFeitas };
};

/** Tarefas conferidas do aluno no livro ou, com `unidades`, só nelas; `null` quando ainda não houve nenhuma. */
export function resumoTarefas(
  b: Banco,
  livros: TurmaGravada[],
  alunoId: number,
  unidades?: Paginas,
): ResumoTarefas | null {
  const s = b.aulas
    .filter((a) => livros.some((t) => t.id === a.turmaId && t.ciclo === a.ciclo))
    .filter((a) => temTarefa(a))
    .filter(
      ({ tarefaUnidade: n }) => !unidades || (n !== null && n >= unidades.de && n <= unidades.ate),
    )
    .flatMap((a) => a.entregas.filter((x) => x.alunoId === alunoId).map((x) => x.situacao));
  return s.length ? contar(s) : null;
}

export function tarefasDaTurma(b: Banco, t: TurmaGravada, podeConferir: boolean): TarefasDaTurma {
  const livro = (data: string | null) =>
    b.livros.find((l) => l.id === cicloNaData(t, data).livroId)!.nome;
  const pessoa = (id: number) => ({
    id,
    foto: fotoDe(b, 'alunos', id),
    nome: b.alunos.find((x) => x.id === id)!.nome,
  });
  const porNome = (x: { nome: string }, y: { nome: string }) =>
    x.nome.localeCompare(y.nome, 'pt-BR');
  const aulas = b.aulas
    .filter((a) => a.turmaId === t.id)
    .sort((x, y) => x.data.localeCompare(y.data));
  return {
    id: t.id,
    nome: t.nome,
    livro: livro(null),
    podeConferir,
    tarefas: aulas
      .flatMap((a, i) => {
        if (!temTarefa(a)) return [];
        const seguinte = aulas.at(i + 1);
        const ids = new Set([
          ...(seguinte?.presencas ?? []).map((p) => p.alunoId),
          ...a.entregas.map((e) => e.alunoId),
        ]);
        return [
          {
            data: a.data,
            texto: a.tarefa,
            paginas: a.tarefaPaginas,
            unidade: a.tarefaUnidade,
            foraDaNota:
              a.tarefaUnidade === null &&
              !!cicloNaData(t, a.data).avaliacao?.criterios.some((c) => c.tarefas),
            livro: livro(a.data),
            aulaSeguinte: seguinte?.data ?? null,
            conferida: a.entregas.length > 0,
            ...contar(a.entregas.map((e) => e.situacao)),
            alunos: [...ids]
              .map((id) => ({
                ...pessoa(id),
                situacao: a.entregas.find((e) => e.alunoId === id)?.situacao ?? null,
                faltou:
                  seguinte?.presencas.some((p) => p.alunoId === id && p.situacao !== 'PRESENTE') ??
                  false,
              }))
              .sort(porNome),
          },
        ];
      })
      .reverse(),
    alunos: alunosDe(b, t)
      .map(({ id }) => ({ ...pessoa(id), resumo: tarefasNoLivro(b, t, id) }))
      .sort(
        (x, y) =>
          (y.resumo?.naoFeitas ?? 0) - (x.resumo?.naoFeitas ?? 0) ||
          (y.resumo?.parte ?? 0) - (x.resumo?.parte ?? 0) ||
          porNome(x, y),
      ),
  };
}
