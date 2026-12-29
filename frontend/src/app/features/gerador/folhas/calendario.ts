import { esc, EventoFolha, iso, logo, noDia, Pedido, STAR, Textos } from './base';

export const CORES = { fe: '#d5101a', re: '#666b87', ev: '#1a7a42', tc: '#c08a00', pr: '#2456c4' };
interface NoMes {
  q: string;
  o: number;
  n: string;
  t: EventoFolha['tipo'];
}
export function calendario(pd: Pedido, l: Textos): string {
  const es = pd.lang === 'es',
    C = 'var(--c1)',
    V = 'var(--c2)',
    ano = pd.ano;
  const L = es
    ? {
        t: 'CALENDARIO ESCOLAR',
        dw: ['D', 'L', 'M', 'X', 'J', 'V', 'S'],
        leg: { ev: 'Evento', tc: 'Clase Temática', pr: 'Evaluación', fe: 'Feriado', re: 'Receso' },
        mais: 'más en la hoja 2',
        todos: 'TODOS LOS EVENTOS',
      }
    : {
        t: 'SCHOOL CALENDAR',
        dw: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
        leg: { ev: 'Event', tc: 'Thematic Class', pr: 'Test', fe: 'Holiday', re: 'Break' },
        mais: 'more on page 2',
        todos: 'ALL EVENTS',
      };
  const lista = pd.eventos.filter(
    (e) => e.inicio.slice(0, 4) <= String(ano) && e.fim.slice(0, 4) >= String(ano),
  );
  const peso = { re: 0, ev: 1, pr: 2, tc: 3, fe: 4 },
    dia: Partial<Record<string, EventoFolha['tipo']>> = {},
    meses = Array.from({ length: 12 }, (): NoMes[] => []);
  [...lista]
    .sort((a, b) => peso[a.tipo] - peso[b.tipo])
    .forEach((e) => {
      for (
        let x = noDia(e.inicio), f = noDia(e.fim), i = 0;
        x <= f && i < 400;
        x.setDate(x.getDate() + 1), i++
      )
        if (x.getFullYear() === ano) dia[iso(x)] = e.tipo;
    });
  lista.forEach((e) => {
    const a = noDia(e.inicio),
      b = noDia(e.fim);
    for (let m = 0; m < 12; m++) {
      const ini = new Date(ano, m, 1, 12),
        fim = new Date(ano, m + 1, 0, 12);
      if (a <= fim && b >= ini) {
        const x = a > ini ? a : ini,
          y = b < fim ? b : fim,
          p = (n: number) => String(n).padStart(2, '0');
        meses[m].push({
          q: p(x.getDate()) + (y > x ? '–' + p(y.getDate()) : ''),
          o: x.getDate(),
          n: e.nome,
          t: e.tipo,
        });
      }
    }
  });
  meses.forEach((m) => m.sort((a, b) => a.o - b.o));
  const linha = (e: NoMes) =>
    `<div style="display:flex;align-items:center;gap:5px;font-size:10px;font-weight:600;line-height:13px;margin-bottom:1.5px;white-space:nowrap;overflow:hidden"><b style="flex:none;min-width:34px;text-align:center;border-radius:7px;background:${CORES[e.t]};color:#fff;font-size:9px;line-height:12.5px;padding:0 3px">${e.q}</b><span style="overflow:hidden;text-overflow:ellipsis">${esc(e.n)}</span></div>`;
  const nomeMes = (i: number) => l.m[i].toUpperCase(),
    MAX = 5;
  const mes = (evs: NoMes[], m: number) => {
    const prim = new Date(ano, m, 1, 12).getDay(),
      tot = new Date(ano, m + 1, 0).getDate();
    const cel = Array.from({ length: 42 }, (_, i) => {
      const n = i - prim + 1,
        fds = i % 7 === 0 || i % 7 === 6,
        fundo = fds ? 'background:#eef0f9;' : '';
      if (n < 1 || n > tot) return `<span style="${fundo}"></span>`;
      const t = dia[iso(new Date(ano, m, n, 12))];
      const num = !t
        ? `<span style="${i % 7 === 0 ? 'color:#d5101a;font-weight:700' : ''}">${n}</span>`
        : t === 're'
          ? `<span style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#d9dbe8;color:#3d4166;font-weight:800">${n}</span>`
          : `<span style="width:100%;height:100%;border-radius:3px;display:flex;align-items:center;justify-content:center;background:${CORES[t]};color:#fff;font-weight:800">${n}</span>`;
      return `<span style="display:flex;align-items:center;justify-content:center;${fundo}">${num}</span>`;
    }).join('');
    const vis = evs.length > MAX ? evs.slice(0, MAX - 1) : evs;
    return `<div style="border:1px solid #c9cde0;border-radius:0;overflow:hidden;height:214px;box-shadow:0 2px 0 #e3e5f2"><div style="background:linear-gradient(rgba(255,255,255,.14),transparent),${C};border-bottom:3px solid ${V};color:#fff;height:23px;display:flex;align-items:center;justify-content:space-between;padding:0 8px"><b style="font-size:14px;font-weight:800;letter-spacing:2.5px">${nomeMes(m)}</b><span style="font-size:9px;font-weight:800;background:#fff;color:${C};border-radius:0;padding:0 6px;line-height:13px">${String(m + 1).padStart(2, '0')}</span></div><div style="display:grid;grid-template-columns:repeat(7,1fr);grid-template-rows:15px repeat(6,15px);row-gap:1px;padding:0 5px;font-size:10.5px;font-weight:500;text-align:center">${L.dw.map((x, i) => `<b style="color:${i === 0 ? '#d5101a' : '#5b6090'};font-size:9px;line-height:15px;border-bottom:1px solid #c9cde0;${i % 6 === 0 ? 'background:#eef0f9' : ''}">${x}</b>`).join('')}${cel}</div><div style="margin:3px 6px 0">${vis.map(linha).join('')}${evs.length > MAX ? `<div style="font-size:9px;font-weight:800;color:#5b6090">+${evs.length - vis.length} ${L.mais}</div>` : ''}</div></div>`;
  };
  const fio = (r = false) =>
    `<i style="width:70px;height:2px;background:linear-gradient(${r ? 270 : 90}deg,transparent,#f2c230)"></i>`;
  const topo = (
    sub: string,
  ) => `<div style="position:relative;overflow:hidden;background:radial-gradient(60% 150% at 50% 0,rgba(255,255,255,.16),transparent),${C};border-radius:16px;border-bottom:6px solid ${V};height:76px;flex:none;display:grid;grid-template-columns:190px 1fr 190px;align-items:center;color:#fff">
<div style="position:absolute;inset:0 auto 0 -30px;width:58px;transform:skewX(-24deg);background:linear-gradient(90deg,${V} 0 55%,#fff 55% 68%,${V} 68% 80%,transparent 80%)"></div>
<div style="padding-left:40px;position:relative">${logo(134, 58)}</div>
<div style="display:flex;flex-direction:column;align-items:center;gap:3px;border-left:2px solid rgba(242,194,48,.7);border-right:2px solid rgba(242,194,48,.7)"><div style="display:flex;align-items:center;gap:7px">${fio()}${STAR(9, '#f2c230')}${STAR(12, '#f2c230')}${STAR(9, '#f2c230')}${fio(true)}</div><div style="font:400 29px/1.05 'Alfa Slab One',serif;letter-spacing:1px">${sub}</div><div style="font-size:9.5px;font-weight:800;letter-spacing:4px;opacity:.85">${es ? 'FECHAS IMPORTANTES · FERIADOS · EVENTOS' : 'IMPORTANT DATES · HOLIDAYS · EVENTS'}</div></div>
<div style="justify-self:center;background:#fff;border-radius:10px;overflow:hidden;width:112px;text-align:center;box-shadow:0 0 0 2px #f2c230"><div style="background:${V};color:#fff;font-size:8.5px;font-weight:800;letter-spacing:4px;padding:2px 0 2px 4px">${es ? 'AÑO' : 'YEAR'}</div><div style="font:400 30px/1.2 'Alfa Slab One',serif;color:${C}">${ano}</div></div></div>`;
  const legenda = `<div style="display:flex;justify-content:center;gap:8px;font-size:10px;font-weight:800">${(
    Object.entries(L.leg) as [EventoFolha['tipo'], string][]
  )
    .map(
      ([k, n]) =>
        `<span style="display:flex;align-items:center;gap:6px;border:1px solid #c9cde0;border-radius:10px;padding:1px 12px;line-height:14px"><i style="width:9px;height:9px;border-radius:50%;background:${k === 're' ? '#b4b8d0' : CORES[k]}"></i>${n}</span>`,
    )
    .join('')}</div>`;
  let out = `<section class="pg" style="padding:16px 24px 12px;gap:8px">${topo(L.t)}<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:7px">${meses.map(mes).join('')}</div>${legenda}</section>`;
  if (meses.some((m) => m.length > MAX))
    out += `<section class="pg" style="padding:16px 24px 12px;gap:10px">${topo(L.todos)}<div style="column-count:4;column-gap:16px">${meses.map((evs, m) => (evs.length ? `<div style="margin-bottom:8px"><div style="font-size:11px;font-weight:800;border-bottom:2px solid ${V};margin-bottom:2px">${nomeMes(m)}</div>${evs.map(linha).join('')}</div>` : '')).join('')}</div></section>`;
  return out;
}
