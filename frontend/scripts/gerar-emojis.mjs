// Gera public/emojis/<idioma>.json a partir do pacote emojibase-data já baixado e extraído:
//   npm pack emojibase-data && tar xzf emojibase-data-*.tgz
//   node scripts/gerar-emojis.mjs <pasta package>
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const origem = process.argv[2];
const destino = new URL('../public/emojis/', import.meta.url);
mkdirSync(destino, { recursive: true });
const COMPONENTES = 2;
for (const [idioma, pasta] of [
  ['pt-BR', 'pt'],
  ['en', 'en'],
  ['es', 'es'],
]) {
  const lista = JSON.parse(readFileSync(`${origem}/${pasta}/data.json`, 'utf8'))
    .filter((e) => e.group !== undefined && e.group !== COMPONENTES)
    .sort((a, b) => a.order - b.order)
    .map((e) => {
      const tons = [1, 2, 3, 4, 5].map((t) => e.skins?.find((s) => s.tone === t)?.emoji);
      return {
        g: e.group,
        e: e.emoji,
        n: e.label,
        b: (e.tags ?? []).join(' '),
        ...(tons.every(Boolean) && { t: tons }),
        ...(e.version >= 13 && { v: e.version }),
      };
    });
  writeFileSync(new URL(`${idioma}.json`, destino), JSON.stringify(lista));
  console.log(idioma, lista.length);
}
copyFileSync(`${origem}/LICENSE`, new URL('LICENCA.txt', destino));
