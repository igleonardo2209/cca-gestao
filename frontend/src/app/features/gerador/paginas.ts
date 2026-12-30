export type Quais = 'todas' | 'pares' | 'impares';

/** Da página `de` até a `ate`, na ordem do livro. */
export const intervalo = (de: number, ate: number, quais: Quais = 'todas'): number[] =>
  Array.from({ length: Math.max(0, ate - de + 1) }, (_, i) => de + i).filter(
    (n) => quais === 'todas' || (n % 2 === 0) === (quais === 'pares'),
  );

/** Lê "1, 3, 5-8" ou "5 a 8". Devolve nulo quando algo não é página deste livro. */
export function lerPaginas(texto: string, ultima: number): number[] | null {
  const partes = texto
    .toLowerCase()
    .replace(/\s*(?:-|–|\ba\b|\bto\b)\s*/g, '-')
    .split(/[\s,;]+/)
    .filter(Boolean);
  const paginas = new Set<number>();
  for (const p of partes) {
    const r = /^(\d{1,4})(?:-(\d{1,4}))?$/.exec(p);
    if (!r) return null;
    const [de, ate] = [Number(r[1]), Number(r[2] ?? r[1])];
    if (de < 1 || ate > ultima || de > ate) return null;
    for (const n of intervalo(de, ate)) paginas.add(n);
  }
  return [...paginas].sort((a, b) => a - b);
}

/** O contrário de `lerPaginas`: junta as seguidas em "5-8". */
export function escreverPaginas(paginas: number[]): string {
  const grupos: [number, number][] = [];
  for (const n of [...paginas].sort((a, b) => a - b)) {
    const g = grupos.at(-1);
    if (g && n === g[1] + 1) g[1] = n;
    else grupos.push([n, n]);
  }
  return grupos
    .map(([a, b]) => (a === b ? `${a}` : b === a + 1 ? `${a}, ${b}` : `${a}-${b}`))
    .join(', ');
}
