// Enquanto a escola não grava as frases, os testes põem som de mentira em duas delas.
const onda = (segundos) => {
  const n = 8000 * segundos;
  const b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24);
  b.writeUInt32LE(8000, 28);
  b.writeUInt16LE(1, 32);
  b.writeUInt16LE(8, 34);
  b.write('data', 36);
  b.writeUInt32LE(n, 40);
  return b;
};
const SOM = { '/som/teste.mp3': onda(0.7), '/som/teste-lento.mp3': onda(1) };
const comSom = (html) => {
  let n = 0;
  return html.replace(/<li(?: data-som="[^"]*")?>(?=\s*<p class="fala")/g, (li) =>
    n++ < 2 ? '<li data-som="teste">' : li,
  );
};
module.exports = { SOM, comSom };
