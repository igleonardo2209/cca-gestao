import { conteudoConfere } from './conteudo-arquivo';

const url = (texto: string) => `data:application/octet-stream;base64,${btoa(texto)}`;
const ZIP = 'PK\x03\x04';
const pacote = (pasta: string, extra = '') =>
  url(`${ZIP}[Content_Types].xml ${pasta}a.xml ${extra}`);

describe('conteúdo do anexo', () => {
  it.each([
    ['a.pdf', url('%PDF-1.7 x')],
    ['a.PNG', url('\x89PNG\r\n\x1a\n...')],
    ['a.jpeg', url('\xff\xd8\xff\xe0')],
    ['a.docx', pacote('word/')],
    ['a.xlsx', pacote('xl/')],
    ['a.pptx', pacote('ppt/')],
  ])('%s verdadeiro passa', (nome, c) => expect(conteudoConfere(nome, c)).toBe(true));

  it.each([
    ['programa renomeado', 'a.pdf', url('MZ\x90\x00')],
    ['página renomeada', 'a.png', url('<html><script>1</script>')],
    ['zip qualquer', 'a.docx', url(`${ZIP}outro`)],
    ['planilha dizendo ser texto', 'a.docx', pacote('xl/')],
    ['documento com macro', 'a.docx', pacote('word/', 'word/vbaProject.bin')],
    ['extensão fora da lista', 'a.exe', url('%PDF-1.7')],
    ['vazio', 'a.pdf', 'data:application/pdf;base64,'],
    ['sem base64', 'a.pdf', 'data:,%PDF-1.7'],
  ])('%s é recusado', (_, nome, c) => expect(conteudoConfere(nome, c)).toBe(false));
});
