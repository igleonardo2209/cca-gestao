import { criteriosNaProva, lacunas, semDivisao } from '../app/features/materiais/modelos';
import { hojeIso, somarDias } from '../app/shared/formatos';
import type { Banco } from './dados';
import type { AvaliacaoGravada, NotaGravada } from './notas';

/**
 * Primeira prova completa e segunda pela metade, em cada turma com avaliação.
 * O aluno 7 foi mal na escrita e está em recuperação; o 3 já se recuperou.
 */
export function notasIniciais(turmas: Banco['turmas']): Pick<Banco, 'avaliacoes' | 'notas'> {
  const avaliacoes: AvaliacaoGravada[] = [];
  const notas: NotaGravada[] = [];
  const hoje = hojeIso();
  for (const t of turmas) {
    // Sem a divisão do professor ainda não dá para ter nota.
    if (!t.avaliacao || !t.vinculos.length || semDivisao(t.avaliacao, 0)) continue;
    const [primeira, segunda] = lacunas(t.avaliacao.unidades, t.avaliacao.unidadesPorProva);
    for (const [prova, dias, quais] of [
      [primeira, 14, criteriosNaProva(t.avaliacao, 0)],
      [segunda, 3, criteriosNaProva(t.avaliacao, 1).slice(0, 2)],
    ] as const)
      for (const [i, c] of quais.entries()) {
        const id = avaliacoes.length + 1;
        const data = somarDias(hoje, -dias);
        avaliacoes.push({
          id,
          turmaId: t.id,
          ciclo: 1,
          prova,
          criterio: c.nome,
          nome: c.nome,
          descricao: '',
          data,
          maximo: c.pontos,
          peso: 1,
          professorId: t.professorId,
        });
        for (const { alunoId } of t.vinculos) {
          const fracao = 0.72 + ((alunoId * 3 + i * 5 + dias) % 7) * 0.04;
          const fraco = i === 0 && prova === primeira && [3, 7].includes(alunoId);
          const valor = Math.round(c.pontos * (fraco ? 0.5 : fracao) * 2) / 2;
          const tentativas = [{ valor, data }];
          if (fraco && alunoId === 3) tentativas.push({ valor: 19, data: somarDias(hoje, -7) });
          notas.push({ avaliacaoId: id, alunoId, tentativas });
        }
      }
  }
  return { avaliacoes, notas };
}
