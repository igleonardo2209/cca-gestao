export interface Caixa {
  x: number;
  y: number;
  l: number;
  a: number;
}
type Medida = Pick<Caixa, 'l' | 'a'>;

/** Distância entre o destaque e o balão, e entre o balão e a borda da tela. */
const FOLGA = 14;
const BORDA = 12;
const entre = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));

/** Menor caixa que contém todas, com uma margem, sem passar da tela. */
export function juntar(caixas: Caixa[], tela: Medida, margem = 6): Caixa | null {
  if (!caixas.length) return null;
  const x = entre(Math.min(...caixas.map((c) => c.x)) - margem, 0, tela.l);
  const y = entre(Math.min(...caixas.map((c) => c.y)) - margem, 0, tela.a);
  const fimX = entre(Math.max(...caixas.map((c) => c.x + c.l)) + margem, 0, tela.l);
  const fimY = entre(Math.max(...caixas.map((c) => c.y + c.a)) + margem, 0, tela.a);
  return { x, y, l: fimX - x, a: fimY - y };
}

/**
 * Onde pôr o balão sem cobrir o destaque: abaixo, acima, à direita ou à esquerda.
 * Se nenhum lado tem espaço, o destaque mostra só o começo do item e o balão fica abaixo.
 */
export function posicionar(
  alvo: Caixa | null,
  balao: Medida,
  tela: Medida,
): { alvo: Caixa | null; x: number; y: number } {
  const naTelaX = (x: number) => entre(x, BORDA, Math.max(BORDA, tela.l - balao.l - BORDA));
  const naTelaY = (y: number) => entre(y, BORDA, Math.max(BORDA, tela.a - balao.a - BORDA));
  if (!alvo)
    return { alvo, x: naTelaX((tela.l - balao.l) / 2), y: naTelaY((tela.a - balao.a) / 2) };
  const largura = balao.l + FOLGA + BORDA;
  const altura = balao.a + FOLGA + BORDA;
  const fimX = alvo.x + alvo.l;
  const fimY = alvo.y + alvo.a;
  if (tela.a - fimY >= altura) return { alvo, x: naTelaX(alvo.x), y: fimY + FOLGA };
  if (alvo.y >= altura) return { alvo, x: naTelaX(alvo.x), y: alvo.y - FOLGA - balao.a };
  if (tela.l - fimX >= largura) return { alvo, x: fimX + FOLGA, y: naTelaY(alvo.y) };
  if (alvo.x >= largura) return { alvo, x: alvo.x - FOLGA - balao.l, y: naTelaY(alvo.y) };
  const y = tela.a - BORDA - balao.a;
  return {
    alvo: { ...alvo, a: Math.max(48, y - FOLGA - alvo.y) },
    x: naTelaX(alvo.x),
    y: naTelaY(y),
  };
}

/** Escurece a tela toda, menos as caixas dadas. Usar com `fill-rule="evenodd"`. */
export function recorte(tela: Medida, abertas: Caixa[]): string {
  const r = 10;
  return [
    `M0 0H${tela.l}V${tela.a}H0Z`,
    ...abertas.map(({ x, y, l, a }) => {
      const c = Math.min(r, l / 2, a / 2);
      return (
        `M${x + c} ${y}h${l - 2 * c}a${c} ${c} 0 0 1 ${c} ${c}v${a - 2 * c}` +
        `a${c} ${c} 0 0 1 ${-c} ${c}h${2 * c - l}a${c} ${c} 0 0 1 ${-c} ${-c}` +
        `v${2 * c - a}a${c} ${c} 0 0 1 ${c} ${-c}Z`
      );
    }),
  ].join('');
}
