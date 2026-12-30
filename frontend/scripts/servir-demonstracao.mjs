// Serve dist/demonstracao como o Cloudflare: aplica o _headers e devolve a página inicial
// para os endereços do sistema. Uso: node scripts/servir-demonstracao.mjs [porta]
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

const raiz = join(import.meta.dirname, '../dist/demonstracao/browser');
const porta = Number(process.argv[2] ?? 4300);
const tipos = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
const cabecalhos = readFileSync(join(raiz, '_headers'), 'utf8')
  .split('\n')
  .filter((l) => l.startsWith('  '))
  .map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]);

createServer((pedido, resposta) => {
  const arquivo = join(raiz, decodeURIComponent(pedido.url.split('?')[0]));
  const serve = arquivo.startsWith(raiz) && existsSync(arquivo) && statSync(arquivo).isFile();
  for (const [nome, valor] of cabecalhos) resposta.setHeader(nome, valor);
  resposta.setHeader(
    'content-type',
    serve ? (tipos[extname(arquivo)] ?? 'application/octet-stream') : 'text/html; charset=utf-8',
  );
  resposta.end(readFileSync(serve ? arquivo : join(raiz, 'index.html')));
}).listen(porta, () => console.log(`http://localhost:${porta}`));
