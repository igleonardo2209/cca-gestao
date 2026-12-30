// Serve o build com o relógio parado numa quarta-feira, durante a aula da turma 1.
const http = require('http'),
  fs = require('fs'),
  path = require('path');
const raiz = path.join(__dirname, 'site/browser');
const tipos = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.json': 'application/json',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
};
const relogio = `<script>(()=>{localStorage.CCA_TUTORIAL_VISTO='1';if(!localStorage.SO_ESCOLA)localStorage.CCA_EXEMPLOS='1';const D=Date,t=new D('2027-03-10T14:10:00').getTime();window.Date=class extends D{constructor(...a){a.length?super(...a):super(t)}static now(){return t}};window.__erros=[];addEventListener('error',e=>__erros.push(String(e.message)));addEventListener('unhandledrejection',e=>__erros.push(String(e.reason)));const c=console.error;console.error=(...a)=>{__erros.push(a.map(String).join(' '));c(...a)}})()</script>`;
const servidor = http.createServer((q, r) => {
  if (q.url === '/__fone') {
    r.setHeader('content-type', 'text/html');
    return r.end(
      '<body style="margin:0"><iframe id=f style="width:390px;height:844px;border:0"></iframe>',
    );
  }
  let p = path.join(raiz, decodeURIComponent(q.url.split('?')[0]));
  if (!p.startsWith(raiz) || !fs.existsSync(p) || fs.statSync(p).isDirectory())
    p = path.join(raiz, 'index.html');
  let b = fs.readFileSync(p);
  if (p.endsWith('index.html')) b = b.toString().replace('<head>', '<head>' + relogio);
  r.setHeader('content-type', tipos[path.extname(p)] || 'application/octet-stream');
  r.end(b);
});
module.exports = servidor;
