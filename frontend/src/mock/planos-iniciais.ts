import { hojeIso, somarDias } from '../app/shared/formatos';
import type { Banco } from './dados';
import { aulasNoDia } from './frequencia';
import type { PlanoGravado } from './planejamento';

/** Duas semanas já planejadas e só a próxima aula de cada turma. A turma 2 fica sem planos à frente. */
export function planosIniciais(b: Pick<Banco, 'turmas' | 'equipe' | 'livros'>): PlanoGravado[] {
  const hoje = hojeIso();
  return b.turmas
    .filter((t) => t.vinculos.length)
    .flatMap((t) => {
      const dias = (de: number, n: number) =>
        Array.from({ length: n }, (_, i) => somarDias(hoje, de + i)).filter(
          (d) => aulasNoDia(t, d).length,
        );
      const frente = t.id === 2 ? [] : dias(0, 14).slice(0, 1);
      return [...dias(-14, 14), ...frente].map((data, n): PlanoGravado => {
        const pedido = t.id === 3 && data >= hoje;
        return {
          turmaId: t.id,
          data,
          conteudo: `Unidade ${Math.floor(n / 2) + 1}: vocabulário e conversação`,
          objetivos: 'Usar o vocabulário novo em frases próprias.',
          atividades: 'Aquecimento em duplas, exercícios do livro e diálogo.',
          material: b.livros.find((l) => l.id === t.livroId)!.nome,
          situacao: pedido ? 'AJUSTE_SOLICITADO' : 'REGISTRADO',
          por: b.equipe.find((c) => c.id === t.professorId)!.nome,
          em: `${somarDias(data, -5)}T18:00:00.000Z`,
          comentarios: pedido
            ? [
                {
                  texto: 'Inclua uma atividade de escuta antes do diálogo.',
                  pedeAjuste: true,
                  por: 'Marcos Teles',
                  em: `${somarDias(hoje, -1)}T18:00:00.000Z`,
                },
              ]
            : [],
          edicoes: [],
        };
      });
    });
}
