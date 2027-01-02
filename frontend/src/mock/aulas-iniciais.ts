import { hojeIso, somarDias } from '../app/shared/formatos';
import type { Banco } from './dados';
import { AulaGravada, aulasNoDia, CorrecaoGravada } from './frequencia';
import type { ReposicaoGravada } from './reposicoes';

/** Quatro semanas de chamadas de exemplo, até ontem. A última da turma 1 fica sem registro, de propósito. */
export function aulasIniciais(b: Pick<Banco, 'turmas' | 'equipe'>): {
  aulas: AulaGravada[];
  correcoes: CorrecaoGravada[];
  reposicoes: ReposicaoGravada[];
} {
  const aulas: AulaGravada[] = [];
  const hoje = hojeIso();
  for (const t of b.turmas) {
    const datas = Array.from({ length: 28 }, (_, i) => somarDias(hoje, i - 28)).filter(
      (d) => aulasNoDia(t, d).length,
    );
    if (t.id === 1) datas.pop();
    let pagina = 0;
    datas.forEach((data, n) => {
      const presencas = t.vinculos
        .filter((v) => v.inicio <= data)
        .map(({ alunoId }) => {
          // O aluno 7 falta dia sim, dia não: aparece em alerta.
          const falta = alunoId === 7 ? n % 2 === 0 : (alunoId + n) % 9 === 0;
          const justificada = falta && alunoId !== 7 && n % 2 === 1;
          return {
            alunoId,
            situacao: justificada
              ? ('JUSTIFICADO' as const)
              : falta
                ? ('AUSENTE' as const)
                : ('PRESENTE' as const),
            justificativa: justificada ? 'Avisou com antecedência.' : '',
          };
        });
      if (!presencas.length) return;
      // De 3 a 5 páginas por aula, variando com a turma.
      const de = pagina + 1;
      pagina += 3 + ((n + t.id) % 3);
      aulas.push({
        turmaId: t.id,
        ciclo: 1,
        data,
        presencas,
        conteudo: `Unidade ${Math.floor(n / 2) + 1}: vocabulário e conversação`,
        atividades: 'Exercícios do livro e diálogo em duplas',
        observacao: '',
        tarefa: 'Fazer todos os exercícios',
        tarefaPaginas: { de, ate: pagina },
        tarefaUnidade: t.avaliacao ? Math.floor(n / 2) + 1 : null,
        entregas: [],
        paginas: { de, ate: pagina },
        por: b.equipe.find((c) => c.id === t.professorId)!.nome,
        em: `${data}T21:00:00.000Z`,
      });
    });
  }
  // Cada tarefa foi conferida na aula seguinte; a última de cada turma ainda espera.
  aulas.forEach((a, i) => {
    const seguinte = aulas[i + 1];
    if (seguinte?.turmaId !== a.turmaId) return;
    a.entregas = seguinte.presencas
      .filter((p) => p.situacao === 'PRESENTE')
      .map(({ alunoId }) => {
        const n = (alunoId * 3 + i) % 7;
        return { alunoId, situacao: n === 0 ? 'NAO_FEZ' : n === 1 ? 'PARTE' : 'FEZ' };
      });
  });
  const ultima = aulas.filter((a) => a.turmaId === 3).at(-1);
  const p = ultima?.presencas.find((x) => x.situacao === 'PRESENTE');
  const comFalta = aulas
    .filter((a) => a.turmaId === 1 && a.presencas.some((x) => x.situacao === 'JUSTIFICADO'))
    .at(-1);
  return {
    aulas,
    reposicoes: comFalta
      ? [
          {
            id: 1,
            alunoId: comFalta.presencas.find((x) => x.situacao === 'JUSTIFICADO')!.alunoId,
            turmaId: 1,
            dataFalta: comFalta.data,
            professorId: b.turmas.find((t) => t.id === 1)!.professorId,
            data: somarDias(hoje, 2),
            inicio: '16:00',
            fim: '17:00',
            situacao: 'MARCADA',
            feito: '',
            por: 'Lívia Rocha',
            em: `${hoje}T12:00:00.000Z`,
          },
        ]
      : [],
    correcoes:
      ultima && p
        ? [
            {
              id: 1,
              turmaId: 3,
              data: ultima.data,
              mudancas: [
                { alunoId: p.alunoId, de: 'PRESENTE', para: 'AUSENTE', justificativa: '' },
              ],
              motivo: 'Marquei a pessoa errada.',
              situacao: 'PENDENTE',
              por: ultima.por,
              em: ultima.em,
              decididaPor: null,
            },
          ]
        : [],
  };
}
