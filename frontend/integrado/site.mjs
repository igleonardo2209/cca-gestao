/** As telas oficiais e o servidor no mesmo endereço, como na produção. Só para os testes. */
import { appendFileSync, createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { createServer as createServerSeguro } from 'node:https';
import { extname, join, normalize } from 'node:path';

// Com certificado, também atende em https na porta seguinte: o Safari só guarda ali o cookie da sessão.
const [pasta, porta, servidor, certificado] = process.argv.slice(2);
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

const FONE =
  '<body style="margin:0"><iframe id=f style="width:390px;height:844px;border:0"></iframe>';
/** Guarda os erros da página para o teste conferir. */
const ERROS = `<script>window.__erros=[];addEventListener('error',e=>__erros.push(String(e.message)));addEventListener('unhandledrejection',e=>__erros.push(String(e.reason)))</script>`;

const atender = (req, res) => {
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
        // Com ROTAS=arquivo, anota o que foi gravado: serve para ver o que o ensaio ainda não toca.
        if (process.env.ROTAS && req.method !== 'GET' && volta.statusCode < 300)
          appendFileSync(process.env.ROTAS, `${req.method} ${req.url.split('?')[0]}\n`);
        res.writeHead(volta.statusCode, volta.headers);
        volta.pipe(res);
      },
    );
    ida.on('error', () => res.writeHead(502).end());
    // Quem fechou a aba deixa de ocupar o servidor: importa no canal de avisos.
    res.on('close', () => ida.destroy());
    return void req.pipe(ida);
  }
  // O motor do Safari abre a tela em uma moldura do tamanho do celular.
  if (req.url === '/__fone')
    return void res.writeHead(200, { 'Content-Type': 'text/html' }).end(FONE);
  let arquivo = join(pasta, normalize(decodeURIComponent(req.url.split('?')[0])));
  if (!existsSync(arquivo) || statSync(arquivo).isDirectory()) arquivo = join(pasta, 'index.html');
  if (arquivo.endsWith('index.html')) {
    res.writeHead(200, { 'Content-Type': TIPOS['.html'] });
    return void res.end(readFileSync(arquivo, 'utf8').replace('<head>', `<head>${ERROS}`));
  }
  res.writeHead(200, { 'Content-Type': TIPOS[extname(arquivo)] ?? 'application/octet-stream' });
  createReadStream(arquivo).pipe(res);
};

createServer(atender).listen(Number(porta));
if (certificado) {
  const pem = readFileSync(certificado);
  createServerSeguro({ key: pem, cert: pem }, atender).listen(Number(porta) + 1);
}
