export class Falha {
  constructor(
    readonly status: number,
    readonly codigo: string,
    readonly dados?: Record<string, unknown>,
  ) {}
}
export function exigirValido(condicao: unknown): asserts condicao {
  if (!condicao) throw new Falha(400, 'dados_invalidos');
}
export const semAcento = (v: string) =>
  v
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase();
export const emailValido = (v: string) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
