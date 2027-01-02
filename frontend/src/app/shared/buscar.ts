import { simplificar } from './formatos';

const limpar = (v: unknown) => simplificar(v).trim().replace(/\s+/g, ' ');

/** Se o texto começa com o que foi digitado, na mesma sequência e sem ligar para acento. */
export const comecaCom = (texto: unknown, termo: string): boolean =>
  limpar(texto).startsWith(limpar(termo));

/** As palavras de um título: sem título que comece com o termo, vale o começo de uma delas. */
export const palavras = (titulo: string): string[] =>
  titulo.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** O telefone como a pessoa pode digitar: com ou sem DDD e pontuação. */
export const telefones = (digitos: string, mascarado: string): string[] => [
  digitos,
  digitos.slice(2),
  mascarado,
  mascarado.replace(/^\(\d+\) /, ''),
];

/**
 * A regra de todas as buscas do sistema (D86): aparecem os nomes que começam com as letras digitadas.
 * Só quando nenhum nome começa assim valem os outros campos, como código, turma e telefone,
 * também pelo começo. Os nomes achados vêm em ordem alfabética.
 */
export function buscar<T>(
  lista: readonly T[],
  termo: string,
  nome: (x: T) => unknown,
  outros: (x: T) => unknown[] = () => [],
): T[] {
  if (!limpar(termo)) return [...lista];
  const achados = lista.filter((x) => comecaCom(nome(x), termo));
  if (!achados.length) return lista.filter((x) => outros(x).some((v) => comecaCom(v, termo)));
  return achados.sort((a, b) => String(nome(a)).localeCompare(String(nome(b)), 'pt-BR'));
}
