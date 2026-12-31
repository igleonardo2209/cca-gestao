import { comecaCom, palavras } from '../../shared/buscar';
import { simplificar } from '../../shared/formatos';

/** Um emoji em `public/emojis/<idioma>.json`, com nomes curtos porque são quase dois mil. */
export interface Emoji {
  /** Categoria. */
  g: number;
  e: string;
  nome: string;
  busca: string;
  /** O mesmo emoji nos cinco tons de pele, do mais claro ao mais escuro. */
  tons?: string[];
}
export interface EmojiGravado {
  g: number;
  e: string;
  n: string;
  b: string;
  t?: string[];
  /** Versão do padrão. Só vem nos recentes, que aparelhos antigos não desenham. */
  v?: number;
}

export const BANDEIRAS = 9;
/** Na ordem das abas: bandeiras primeiro, que é o que a escola mais usa. */
export const CATEGORIAS = [
  { g: BANDEIRAS, chave: 'bandeiras', icone: '🏁' },
  { g: 0, chave: 'rostos', icone: '😀' },
  { g: 1, chave: 'pessoas', icone: '👋' },
  { g: 3, chave: 'animais', icone: '🐻' },
  { g: 4, chave: 'comida', icone: '🍎' },
  { g: 5, chave: 'viagens', icone: '🚀' },
  { g: 6, chave: 'atividades', icone: '⚽' },
  { g: 7, chave: 'objetos', icone: '💡' },
  { g: 8, chave: 'simbolos', icone: '❤️' },
] as const;

/** Vazio ou exatamente um emoji, contando como um só os compostos, como bandeiras. */
export function emojiValido(v: string): boolean {
  if (!v) return true;
  const partes = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(v)];
  return partes.length === 1 && /\p{Extended_Pictographic}|\p{RI}{2}|\u20e3/u.test(v);
}

/** ❤ e ❤️ são o mesmo desenho: o segundo só traz junto um sinal que não aparece. */
export const mesmoEmoji = (a: string, b: string) =>
  a.replace(/\ufe0f/g, '') === b.replace(/\ufe0f/g, '');

const pais = (x: { e: string }) => /^\p{RI}{2}$/u.test(x.e);

/** Deixa de fora os que este aparelho não sabe desenhar. Países vêm primeiro, em ordem alfabética. */
export function prepararEmojis(
  lista: EmojiGravado[],
  idioma: string,
  desenha: (emoji: string) => boolean,
): Emoji[] {
  const prontos = lista
    .filter((x) => !x.v || desenha(x.e))
    .map((x) => ({ g: x.g, e: x.e, nome: x.n, busca: simplificar(`${x.n} ${x.b}`), tons: x.t }));
  const paises = prontos.filter(pais).sort((a, b) => a.nome.localeCompare(b.nome, idioma));
  return [...paises, ...prontos.filter((x) => !pais(x))];
}

/** Pelo começo das palavras. Primeiro os nomes que começam assim, depois o resto do nome e o assunto. */
export function buscarEmojis(lista: Emoji[], texto: string): Emoji[] {
  const colado = texto.trim();
  if (colado && emojiValido(colado))
    return [lista.find((x) => x.e === colado) ?? { g: -1, e: colado, nome: colado, busca: '' }];
  const partes = simplificar(texto).split(/\s+/).filter(Boolean);
  const tem = (v: string) => {
    const dele = palavras(v);
    return partes.every((p) => dele.some((d) => d.startsWith(p)));
  };
  const ordem = (x: Emoji) => (comecaCom(x.nome, texto) ? 0 : tem(simplificar(x.nome)) ? 1 : 2);
  return lista
    .filter((x) => tem(x.busca))
    .map((x) => ({ x, o: ordem(x) }))
    .sort((a, b) => a.o - b.o)
    .map(({ x }) => x);
}

/** Pinta de preto e de branco: emoji de verdade tem cor própria e sai igual, letra ou quadradinho não. */
export function desenhaEmoji(emoji: string): boolean {
  const c = document.createElement('canvas');
  c.width = c.height = 24;
  const tela = c.getContext('2d', { willReadFrequently: true });
  if (!tela) return true;
  tela.textBaseline = 'top';
  tela.font = '16px Bandeiras, sans-serif';
  const pintar = (cor: string) => {
    tela.clearRect(0, 0, 24, 24);
    tela.fillStyle = cor;
    tela.fillText(emoji, 0, 0);
    return tela.getImageData(0, 0, 24, 24).data;
  };
  const preto = pintar('#000');
  const branco = pintar('#fff');
  // Composto que o aparelho não conhece sai em pedaços, mais largo que um emoji só.
  const largo = tela.measureText(emoji).width > tela.measureText('😀').width * 1.5;
  return !largo && preto.some((v) => v) && preto.every((v, i) => v === branco[i]);
}
