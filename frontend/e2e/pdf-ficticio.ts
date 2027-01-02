/** PDF mínimo, sem conteúdo de editora: cada página traz só o próprio número. */
export function pdfFicticio(paginas: number): Buffer {
  const objetos: string[] = ['<< /Type /Catalog /Pages 2 0 R >>'];
  const filhos = Array.from({ length: paginas }, (_, i) => `${4 + i * 2} 0 R`).join(' ');
  objetos.push(`<< /Type /Pages /Kids [${filhos}] /Count ${paginas} >>`);
  objetos.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  for (let i = 1; i <= paginas; i++) {
    const desenho = `BT /F1 90 Tf 200 400 Td (${i}) Tj ET`;
    objetos.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${objetos.length + 2} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`,
      `<< /Length ${desenho.length} >>\nstream\n${desenho}\nendstream`,
    );
  }
  let texto = '%PDF-1.4\n';
  const posicoes = objetos.map((o, i) => {
    const onde = texto.length;
    texto += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return String(onde).padStart(10, '0');
  });
  const tabela = texto.length;
  texto += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  texto += posicoes.map((p) => `${p} 00000 n \n`).join('');
  texto += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${tabela}\n%%EOF`;
  return Buffer.from(texto, 'latin1');
}
