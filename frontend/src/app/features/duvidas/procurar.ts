import { simplificar } from '../../shared/formatos';
import { palavras } from '../../shared/buscar';

/** O que se pode ler de uma dúvida, no idioma da tela. */
export interface Legivel {
  pergunta: string;
  caminho: string[];
  dica: string;
  palavras: string;
}

/** Palavras que não ajudam a achar: aparecem em qualquer pergunta. */
const VAZIAS = new Set(
  (
    'a o as os um uma de do da dos das no na nos nas em e ou para pra por com que quero preciso ' +
    'como faco fazer faz onde fica eu meu minha se ao ver ' +
    'how do i the an to of in on my is what where can want need and or for ' +
    'el la los las un una del al y en mi que quiero necesito donde hago hacer se su'
  ).split(' '),
);

const separar = (texto: string) => palavras(simplificar(texto));

/** "lançando" acha "lançar": em palavras compridas, vale o começo delas. */
const casa = (escrita: string, termo: string) =>
  escrita.startsWith(termo) ||
  (termo.length > 5 && escrita.startsWith(termo.slice(0, Math.max(5, termo.length - 3))));

/**
 * Aqui a pessoa escreve uma dúvida, não um nome, então a regra não é a das listas (D86, D122): vale
 * qualquer palavra da pergunta, do caminho, da dica ou parecida com elas. Vêm primeiro as que têm
 * mais palavras digitadas e, entre elas, as que as têm na própria pergunta.
 */
export function procurar<T>(lista: readonly T[], termo: string, ler: (x: T) => Legivel): T[] {
  const todas = separar(termo);
  const uteis = todas.filter((p) => !VAZIAS.has(p));
  const termos = uteis.length ? uteis : todas;
  if (!termos.length) return [...lista];
  const notas = lista.map((item, ordem) => {
    const x = ler(item);
    const campos: [string[], number][] = [
      [separar(x.pergunta), 6],
      [separar(x.palavras), 4],
      [separar(x.caminho.join(' ')), 3],
      [separar(x.dica), 1],
    ];
    const pontos = termos.map((t) =>
      Math.max(...campos.map(([c, peso]) => (c.some((p) => casa(p, t)) ? peso : 0))),
    );
    return {
      item,
      ordem,
      achadas: pontos.filter(Boolean).length,
      pontos: pontos.reduce((a, b) => a + b, 0),
    };
  });
  const melhor = Math.max(...notas.map((n) => n.achadas));
  if (!melhor) return [];
  return notas
    .filter((n) => n.achadas === melhor)
    .sort((a, b) => b.pontos - a.pontos || a.ordem - b.ordem)
    .map((n) => n.item);
}
