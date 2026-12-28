/**
 * Código de 6 dígitos que muda a cada 30 segundos (RFC 6238), igual ao dos aplicativos de celular.
 * Só na simulação: no sistema real, o servidor gera e confere, e o segredo fica cifrado.
 */
const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const PASSO = 30_000;

const girar = (n: number, b: number) => (n << b) | (n >>> (32 - b));

export function sha1(m: Uint8Array): Uint8Array {
  const total = (((m.length + 8) >> 6) + 1) * 64;
  const bloco = new Uint8Array(total);
  bloco.set(m);
  bloco[m.length] = 0x80;
  const v = new DataView(bloco.buffer);
  v.setUint32(total - 4, m.length * 8);
  let h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  for (let i = 0; i < total; i += 64) {
    const w = Array.from({ length: 16 }, (_, j) => v.getInt32(i + j * 4));
    for (let j = 16; j < 80; j++) w[j] = girar(w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16], 1);
    let [a, b, c, d, e] = h;
    for (let j = 0; j < 80; j++) {
      const [f, k] =
        j < 20
          ? [(b & c) | (~b & d), 0x5a827999]
          : j < 40
            ? [b ^ c ^ d, 0x6ed9eba1]
            : j < 60
              ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc]
              : [b ^ c ^ d, 0xca62c1d6];
      const x = (girar(a, 5) + f + e + k + w[j]) | 0;
      [e, d, c, b, a] = [d, c, girar(b, 30), a, x];
    }
    h = [h[0] + a, h[1] + b, h[2] + c, h[3] + d, h[4] + e].map((n) => n | 0);
  }
  const saida = new DataView(new ArrayBuffer(20));
  h.forEach((n, i) => saida.setInt32(i * 4, n));
  return new Uint8Array(saida.buffer);
}

function hmac(chave: Uint8Array, m: Uint8Array): Uint8Array {
  const k = new Uint8Array(64);
  k.set(chave.length > 64 ? sha1(chave) : chave);
  const junto = (x: number, resto: Uint8Array) =>
    sha1(Uint8Array.from([...k.map((b) => b ^ x), ...resto]));
  return junto(0x5c, junto(0x36, m));
}

function deBase32(texto: string): Uint8Array {
  const bits = [...texto].map((c) => ALFABETO.indexOf(c).toString(2).padStart(5, '0')).join('');
  return Uint8Array.from(bits.match(/.{8}/g) ?? [], (b) => parseInt(b, 2));
}

/** 160 bits, em 32 letras. */
export const novoSegredo = (): string =>
  [...crypto.getRandomValues(new Uint8Array(32))].map((n) => ALFABETO[n % 32]).join('');

export const passoDe = (quando = Date.now()): number => Math.floor(quando / PASSO);

export function codigoDe(segredo: string, passo = passoDe()): string {
  const contador = new DataView(new ArrayBuffer(8));
  contador.setUint32(0, Math.floor(passo / 2 ** 32));
  contador.setUint32(4, passo >>> 0);
  const h = hmac(deBase32(segredo), new Uint8Array(contador.buffer));
  const inicio = h[19] & 15;
  const n = new DataView(h.buffer).getUint32(inicio) & 0x7fffffff;
  return String(n % 1_000_000).padStart(6, '0');
}

/** O passo do código, com folga de 30 s para relógio adiantado ou atrasado. Um código não vale duas vezes. */
export function conferirCodigo(segredo: string, codigo: string, ultimo: number): number | null {
  const agora = passoDe();
  return (
    [agora, agora - 1, agora + 1].find((p) => p > ultimo && codigoDe(segredo, p) === codigo) ?? null
  );
}
