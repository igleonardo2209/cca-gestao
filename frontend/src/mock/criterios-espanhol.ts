import type { Avaliacao } from '../app/features/materiais/modelos';
import type { Banco } from './dados';
import type { AvaliacaoGravada } from './notas';
import { provasDe } from './regras-turma';
import { AVISO_TESTE } from './turmas-de-teste';
import type { TurmaGravada } from './turmas';

const LIBRO = 2;
const PARTICIPACAO = 3;
const MUDARAM = [LIBRO, PARTICIPACAO];

/**
 * Libro de ejercicios e Participação deixam de valer o mesmo (D90).
 * Só troca o que ainda está como o sistema trazia. Unidade em que um dos dois já tem nota lançada fica
 * como está, para o boletim não mudar; nas turmas de teste, a nota acompanha o novo valor.
 */
export function comCriteriosEspanhol(
  b: Banco,
  volumes: string[],
  espacio: (volume: string) => Avaliacao,
): void {
  for (const volume of volumes) {
    const nova = espacio(volume);
    const antiga = emMetades(nova);
    const nomes = (a: Avaliacao) => a.criterios.map((c) => `${c.nome}${!!c.livre}`).join();
    const igual = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
    const livro = b.livros.find((l) => l.nome === `Espacio Joven ${volume}`);
    if (!livro) continue;
    const { ativo } = livro;
    if (ativo && nomes(ativo) === nomes(nova) && igual(ativo.porProva, antiga))
      livro.ativo = { ...ativo, porProva: nova.porProva, versao: ativo.versao + 1 };
    for (const t of b.turmas) {
      const a = t.avaliacao;
      if (t.livroId !== livro.id || t.situacao !== 'ATIVA' || t.fechamento.finalizada) continue;
      if (!a?.porProva || nomes(a) !== nomes(nova)) continue;
      const provas = provasDe(t);
      let mudou = false;
      a.porProva = a.porProva.map((linha, i) => {
        if (!igual(linha, antiga[i]) || !atualizar(b, t, provas[i], nova, i)) return linha;
        mudou = true;
        return structuredClone(nova.porProva![i]);
      });
      if (mudou) a.versao++;
    }
  }
}

/** Como era até a versão 36: metade do que sobra para cada um. */
const emMetades = (a: Avaliacao) =>
  a.porProva!.map((linha) => {
    const metade = (linha[LIBRO].pontos! + linha[PARTICIPACAO].pontos!) / 2;
    return linha.map((v, i) => (MUDARAM.includes(i) ? { ...v, pontos: metade } : v));
  });

/** Ajusta as avaliações da unidade ao novo valor. Falso quando ela precisa ficar como está. */
function atualizar(
  b: Banco,
  t: TurmaGravada,
  prova: string,
  nova: Avaliacao,
  unidade: number,
): boolean {
  const notas = (a: AvaliacaoGravada) => b.notas.filter((n) => n.avaliacaoId === a.id);
  const pares = MUDARAM.flatMap((i) =>
    b.avaliacoes
      .filter(
        (a) =>
          a.turmaId === t.id &&
          a.ciclo === t.ciclo &&
          a.prova === prova &&
          a.criterio === nova.criterios[i].nome,
      )
      .map((a) => ({ a, pontos: nova.porProva![unidade][i].pontos! })),
  );
  const comNota = pares.some(({ a }) => notas(a).length > 0);
  const mexida = pares.some(({ a }) => b.alteracoes.some((x) => x.avaliacaoId === a.id));
  if (comNota && (mexida || !deTeste(b, t))) return false;
  for (const { a, pontos } of pares) {
    const fator = pontos / a.maximo;
    for (const n of notas(a))
      for (const x of n.tentativas) x.valor = Math.min(pontos, Math.round(x.valor * fator * 2) / 2);
    a.maximo = pontos;
  }
  return true;
}

const deTeste = (b: Banco, t: TurmaGravada) =>
  t.nome.startsWith('Teste ') &&
  t.vinculos.every((v) => b.alunos.find((x) => x.id === v.alunoId)?.observacao === AVISO_TESTE);
