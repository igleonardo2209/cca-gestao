import type { Banco } from './dados';

/**
 * Só para testes: devolve o Espacio Joven A1 ao tempo em que o professor dividia o que sobra da
 * prova (D54). A opção continua no cadastro do livro.
 */
export function comDivisaoDoProfessor(b: Banco): void {
  const livro = b.livros.find((l) => l.id === 9)!;
  const { criterios, porProva } = livro.ativo!;
  criterios.forEach((c, i) => i && (c.livre = true));
  for (const linha of porProva!) for (const v of linha.slice(1)) v.pontos = null;
  const turma = b.turmas.find((t) => t.id === 5)!;
  turma.avaliacao = structuredClone(livro.ativo);
  const dela = new Set(b.avaliacoes.filter((a) => a.turmaId === 5).map((a) => a.id));
  b.avaliacoes = b.avaliacoes.filter((a) => !dela.has(a.id));
  b.notas = b.notas.filter((n) => !dela.has(n.avaliacaoId));
}
