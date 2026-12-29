import { lacunas } from '../../materiais/modelos';
import { campo, Pedido, Textos } from './base';

/** Sem livro escolhido, a folha sai com a divisão mais comum, em branco. */
const PADRAO = { en: lacunas(16, 2), es: lacunas(6, 1) };
/** As provas do livro, pelas unidades que cobrem. */
export const provasDaFolha = (pd: Pedido): string[] =>
  pd.avaliacao ? lacunas(pd.avaliacao.unidades, pd.avaliacao.unidadesPorProva) : PADRAO[pd.lang];
/** Reparte a largura que sobra entre `n` colunas iguais. */
export const colunas = (inicio: number[], n: number, fim: number[] = []): string => {
  const sobra = 1063 - [...inicio, ...fim].reduce((s, v) => s + v, 0);
  return [...inicio, ...Array.from({ length: n }, () => sobra / n), ...fim]
    .map((w) => `<col style="width:${w}px">`)
    .join('');
};
export const diasDe = (pd: Pedido, l: Textos): string => pd.idias.map((i) => l.dd[i]).join(l.and);
/** Turma, livro, professor e dias, em cima da tabela. */
export const identificacao = (pd: Pedido, l: Textos): string =>
  `<div style="display:flex;gap:8px;flex:none">${campo(1.3, l.cls, pd.turma, true)}${campo(2.1, l.level, pd.livro, true)}${campo(1.3, l.teacher, pd.professor, true)}${campo(2.7, l.dys, diasDe(pd, l), true)}</div>`;
