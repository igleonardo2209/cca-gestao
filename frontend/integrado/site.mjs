/** As telas oficiais e o servidor no mesmo endereço, como na produção. Só para os testes. */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { extname, join, normalize } from 'node:path';

const [pasta, porta, servidor] = process.argv.slice(2);
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

createServer((req, res) => {
  if (req.url.startsWith('/api/')) {
    const ida = request(
      {
        host: 'localhost',
        port: servidor,
        path: req.url,
        method: req.method,
        headers: req.headers,
      },
      (volta) => {
        res.writeHead(volta.statusCode, volta.headers);
        volta.pipe(res);
      },
    );
    ida.on('error', () => res.writeHead(502).end());
    return void req.pipe(ida);
  }
  let arquivo = join(pasta, normalize(decodeURIComponent(req.url.split('?')[0])));
  if (!existsSync(arquivo) || statSync(arquivo).isDirectory()) arquivo = join(pasta, 'index.html');
  res.writeHead(200, { 'Content-Type': TIPOS[extname(arquivo)] ?? 'application/octet-stream' });
  createReadStream(arquivo).pipe(res);
}).listen(Number(porta));
