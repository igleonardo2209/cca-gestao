// Falha se a API simulada ou as contas de demonstração entrarem no build de produção.
import { readdirSync, readFileSync } from 'node:fs';
const pasta = 'dist/frontend/browser';
const achados = readdirSync(pasta, { recursive: true })
  .filter((f) => f.endsWith('.js'))
  .filter((f) => /CCA_API_SIMULADA|demo-cca-/.test(readFileSync(`${pasta}/${f}`, 'utf8')));
if (achados.length) {
  console.error('Build de produção contém a simulação:', achados.join(', '));
  process.exit(1);
}
console.log('Produção sem código de simulação.');
