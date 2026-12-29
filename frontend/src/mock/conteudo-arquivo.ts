/** Início do arquivo de cada formato. Renomear um programa para .pdf não o faz passar. */
const COMECA = (...bytes: number[]) => bytes.map((b) => String.fromCharCode(b)).join('');
const JPG = COMECA(0xff, 0xd8, 0xff);
const PNG = COMECA(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const ZIP = COMECA(0x50, 0x4b, 0x03, 0x04);

/** Os do Office são pacotes ZIP: a pasta de dentro diz qual é. Com macro, não entra. */
const office = (pasta: string) => (c: string) =>
  c.startsWith(ZIP) &&
  c.includes('[Content_Types].xml') &&
  c.includes(pasta) &&
  !/vbaProject/i.test(c);

const CONFERE: Record<string, (conteudo: string) => boolean> = {
  pdf: (c) => c.slice(0, 1024).includes('%PDF-'),
  jpg: (c) => c.startsWith(JPG),
  jpeg: (c) => c.startsWith(JPG),
  png: (c) => c.startsWith(PNG),
  docx: office('word/'),
  xlsx: office('xl/'),
  pptx: office('ppt/'),
};

/** O conteúdo é mesmo do formato que a extensão diz? O servidor repete isto e passa o antivírus. */
export function conteudoConfere(nome: string, dataUrl: string): boolean {
  const base64 = /^data:[^,]*;base64,(.*)$/s.exec(dataUrl)?.[1];
  const formato = CONFERE[nome.split('.').at(-1)!.toLowerCase()];
  if (!base64 || !formato) return false;
  try {
    return formato(atob(base64));
  } catch {
    return false;
  }
}
