import { paraAulas } from './aulas';
import { Pedido, TEXTOS, TipoFolha } from './base';
import { calendario } from './calendario';
import { chamada } from './chamada';
import { diario, diarioES } from './diario';
import { livros, materiais } from './listas';
import { notas, notasEspanhol } from './notas';
import { notasGerais } from './notas-gerais';
import { avaliacao, avaliacaoES } from './thematic';

const FOLHAS: Record<TipoFolha, (pd: Pedido, es: boolean) => string> = {
  p: (pd) => chamada(pd, TEXTOS[pd.lang]),
  tc: (pd) => chamada(pd, TEXTOS[pd.lang]),
  d: (pd, es) => (es ? diarioES : diario)(pd, TEXTOS[pd.lang]),
  n: (pd, es) => (es ? notasEspanhol : notas)(pd, TEXTOS[pd.lang]),
  ng: (pd) => notasGerais(pd, TEXTOS[pd.lang]),
  t: (pd, es) => (es ? avaliacaoES : avaliacao)(pd, TEXTOS[pd.lang]),
  au: paraAulas,
  m: materiais,
  lv: livros,
  cal: (pd) => calendario(pd, TEXTOS[pd.lang]),
};
/** O HTML do documento. Quem digita nunca escreve HTML: todo texto passa por `esc` nas folhas. */
export const desenhar = (pd: Pedido): string => FOLHAS[pd.doc](pd, pd.lang === 'es');
/** Só a lista de materiais e as folhas de apoio são em pé. */
export const emPe = (pd: Pick<Pedido, 'doc' | 'aula'>): boolean =>
  pd.doc === 'm' || (pd.doc === 'au' && pd.aula !== 'draw');
