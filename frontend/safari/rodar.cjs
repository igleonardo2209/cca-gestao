// Uso: npm run safari [-- filtro]. Precisa, no Ubuntu: apt-get install webkit2gtk-driver xvfb
require('fs').mkdirSync(__dirname + '/fotos', { recursive: true });
const servidor = require('./servidor.cjs');
const { fone } = require('./fone.cjs');
const { T } = require('./testes.cjs');
const filtro = process.argv[2];
const fila = Object.keys(T).filter((k) => !filtro || new RegExp(filtro).test(k));
let ok = 0;
const ruim = [];
(async () => {
  await new Promise((r) => servidor.listen(4400, r));
  const t0 = Date.now();
  await Promise.all(
    [1, 2, 3, 4].map(async (n) => {
      for (let k; (k = fila.shift());) {
        let f;
        try {
          f = await fone(n);
          await T[k](f);
          if (f.achados.length) throw Error(f.achados.join('\n   '));
          ok++;
        } catch (e) {
          ruim.push(k + '\n   ' + e.message.slice(0, 1500));
          await f?.foto('FALHA ' + k.replace(/\W+/g, '-')).catch(() => {});
        } finally {
          await f?.fechar();
          await new Promise((r) => setTimeout(r, 300));
        }
      }
    }),
  );
  console.log(
    `${ok} passaram, ${ruim.length} falharam, ${Math.round((Date.now() - t0) / 1000)} s\n` +
      ruim.join('\n'),
  );
  process.exit(ruim.length ? 1 : 0);
})();
