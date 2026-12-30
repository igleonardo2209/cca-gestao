/** Uma página já desenhada, em JPEG. */
export interface FolhaPronta {
  jpeg: Uint8Array<ArrayBuffer>;
  largura: number;
  altura: number;
}
/** A4 em pontos, e a beirada de 7 mm que as impressoras não alcançam. */
const [CURTO, LONGO, MARGEM] = [595.28, 841.89, 20];

/**
 * Um PDF A4 com uma página por folha, inteira e centralizada. Página deitada ganha folha deitada.
 * Imprimir o PDF não depende de como cada navegador trata margem e tamanho de papel.
 */
export function montarPdf(folhas: FolhaPronta[]): Blob {
  const partes: BlobPart[] = [];
  const posicoes: number[] = [];
  let tamanho = 0;
  const por = (p: string | Uint8Array<ArrayBuffer>) => {
    partes.push(p);
    tamanho += p.length;
  };
  const objeto = (texto: string, dados?: Uint8Array<ArrayBuffer>) => {
    posicoes.push(tamanho);
    por(`${posicoes.length} 0 obj\n${texto}\n`);
    if (dados) {
      por('stream\n');
      por(dados);
      por('\nendstream\n');
    }
    por('endobj\n');
  };
  por('%PDF-1.4\n');
  objeto('<< /Type /Catalog /Pages 2 0 R >>');
  const filhos = folhas.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  objeto(`<< /Type /Pages /Kids [${filhos}] /Count ${folhas.length} >>`);
  folhas.forEach(({ jpeg, largura, altura }, i) => {
    const n = 3 + i * 3;
    const [w, h] = largura > altura ? [LONGO, CURTO] : [CURTO, LONGO];
    const escala = Math.min((w - 2 * MARGEM) / largura, (h - 2 * MARGEM) / altura);
    const [iw, ih] = [largura * escala, altura * escala];
    const medidas = [iw, 0, 0, ih, (w - iw) / 2, (h - ih) / 2].map((x) => x.toFixed(2)).join(' ');
    const desenho = `q ${medidas} cm /P Do Q`;
    objeto(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Contents ${n + 1} 0 R /Resources << /XObject << /P ${n + 2} 0 R >> >> >>`,
    );
    objeto(`<< /Length ${desenho.length} >>\nstream\n${desenho}\nendstream`);
    objeto(
      `<< /Type /XObject /Subtype /Image /Width ${largura} /Height ${altura} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`,
      jpeg,
    );
  });
  const tabela = tamanho;
  por(`xref\n0 ${posicoes.length + 1}\n0000000000 65535 f \n`);
  por(posicoes.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join(''));
  por(`trailer\n<< /Size ${posicoes.length + 1} /Root 1 0 R >>\nstartxref\n${tabela}\n%%EOF`);
  return new Blob(partes, { type: 'application/pdf' });
}
