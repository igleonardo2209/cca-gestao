import { montarPdf } from './montar-pdf';

const folha = (largura: number, altura: number) => ({
  jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
  largura,
  altura,
});

describe('PDF das páginas escolhidas', () => {
  it('encaixa cada página inteira no A4, com margem e na direção dela', async () => {
    const texto = await montarPdf([folha(1000, 1300), folha(1600, 900), folha(500, 3000)]).text();
    expect(texto.match(/\/MediaBox \[0 0 [\d.]+ [\d.]+\]/g)).toEqual([
      '/MediaBox [0 0 595.28 841.89]',
      '/MediaBox [0 0 841.89 595.28]',
      '/MediaBox [0 0 595.28 841.89]',
    ]);
    const medidas = [...texto.matchAll(/q ([\d.]+) 0.00 0.00 ([\d.]+) ([\d.]+) ([\d.]+) cm/g)];
    expect(medidas).toHaveLength(3);
    medidas.forEach((m, i) => {
      const [w, h, x, y] = m.slice(1).map(Number);
      const [folhaW, folhaH] = i === 1 ? [841.89, 595.28] : [595.28, 841.89];
      expect(Math.min(x, y)).toBeCloseTo(20, 1);
      expect(x * 2 + w).toBeCloseTo(folhaW, 0);
      expect(y * 2 + h).toBeCloseTo(folhaH, 0);
    });
  });
});
