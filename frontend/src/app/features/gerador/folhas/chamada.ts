import {
  blocos,
  datas,
  esc,
  folha,
  logo,
  noDia,
  paginasDeNomes,
  Pedido,
  STAR,
  Textos,
} from './base';

export function chamada(pd: Pedido, l: Textos): string {
  const { nomes, idias } = pd,
    nd = pd.doc === 'tc' ? 1 : idias.length,
    es = pd.lang === 'es',
    tc = pd.doc === 'tc';
  let h = '';
  // linhas para preencher (Conversation Club)
  const linha = (t: string) =>
    `<div style="border-bottom:1px solid ${es ? '#d9a900' : '#8a90bd'};margin-bottom:10px;line-height:18px;min-height:19px">${t}</div>`;
  // estrela vazada para pintar: quem ganhou a competição do dia
  const estrela = `<td style="padding:0"><svg width="28" height="28" viewBox="0 0 24 24" style="display:block;margin:auto"><path d="M12 1.8l3.1 6.4 7 1-5.1 4.9 1.2 7-6.2-3.3-6.2 3.3 1.2-7L1.9 9.2l7-1z" fill="#fff" stroke="${es ? '#c99700' : '#14175c'}" stroke-width="1.4" stroke-linejoin="round"/></svg></td>`;
  const linTc = (c: string, t: string) =>
    `<td class="${c}" style="vertical-align:bottom;padding:0 10px;font-weight:700">${linha(esc(t))}</td>`;
  const R = '#aa151b',
    Y = '#f1bf00',
    claro = ['#fdf2cc', '#fbdcde'],
    fx = es ? `background:${Y};color:${R}` : 'background:var(--c1)',
    ac = es ? Y : '#d5101a';
  blocos(pd, l, datas(pd)).forEach((b) =>
    paginasDeNomes(nomes, 10).forEach((g, pi) => {
      const ds = b.ds,
        w = (tc ? 253 : 728) / Math.max(1, ds.length),
        ms: { m: number; n: number }[] = [];
      ds.forEach((x) => {
        const u = ms[ms.length - 1];
        if (u?.m === x.getMonth()) u.n++;
        else ms.push({ m: x.getMonth(), n: 1 });
      });
      const titulo = tc
        ? es
          ? 'CLUB DE CONVERSACIÓN'
          : 'CONVERSATION CLUB'
        : nd === 1
          ? l.cls1(l.dd[idias[0]])
          : nd === 2
            ? idias.map((i) => l.dd[i]).join(' / ')
            : l.p[1];
      const frase = tc ? l.every() : nd === 1 ? l.every(l.dd[idias[0]]) : l.every();
      const cor = (m: number) => (es ? m % 2 : ms.findIndex((y) => y.m === m) % 2);
      const mes = (m: { m: number; n: number }, i: number) => {
        let n = l.m[m.m];
        if (n.length * 7.5 > m.n * w - 4) n = n.slice(0, 3);
        const p = es ? m.m % 2 : i % 2,
          f = es && !p ? R : '#fff',
          st = n.length * 7.5 + 30 < m.n * w ? STAR(10, f) : '';
        return `<th colspan="${m.n}" style="background:${es ? (p ? R : Y) : `var(--${p ? 'c2' : 'c1'})`};color:${f}">${st} ${n} ${st}</th>`;
      };
      const pill = (r: string, v: string) =>
        `<div style="border:2px solid ${es ? Y : 'var(--c1)'};border-radius:20px;padding:0 12px;height:38px;display:flex;align-items:center;gap:5px;white-space:nowrap;overflow:hidden;text-transform:uppercase">${STAR(14, es ? R : 'var(--c2)')} <span style="display:flex;align-items:baseline;gap:5px;line-height:20px">${r}: <span style="font-weight:600;text-transform:none;line-height:20px">${esc(v)}</span></span></div>`;
      h += folha(
        '22px 30px',
        es ? 7 : 10,
        `<div style="background:${es ? R : 'var(--c1)'};color:#fff;border-radius:${es ? '0' : '16px 16px 0 0'};height:104px;flex:none;padding:0 24px 0 14px;display:flex;justify-content:space-between;align-items:center">${logo(220, 88)}<div style="text-align:center">${STAR(12, ac)}${STAR(16, '#fff')}${STAR(22, ac)}${STAR(16, '#fff')}${STAR(12, ac)}<div style="font-family:'Alfa Slab One',serif;font-size:${titulo.length > 22 ? 31 : 38}px;text-transform:uppercase;line-height:1.2">${titulo}</div><div style="font-size:13px;font-weight:700;letter-spacing:4px;color:${es ? Y : '#fff'}">${l.p[0]}</div></div><div style="width:196px;text-align:right;font-size:13px;font-weight:700;line-height:1.6">${b.rotulo}<br><span style="font:400 28px 'Alfa Slab One',serif">${tc ? noDia(pd.data).getFullYear() : pd.ano}</span></div></div>
<div style="display:flex;gap:6px;height:14px;flex:none;margin-top:${es ? -4 : -8}px">${Array.from({ length: 23 }, (_, i) => `<div style="flex:1;background:${es ? (i % 2 ? Y : R) : `var(--${i % 2 ? 'c1' : 'c2'})`}"></div>`).join('')}</div>
<div style="display:grid;grid-template-columns:${tc ? 'minmax(0,1.6fr) minmax(0,1fr) minmax(0,.9fr) minmax(0,.8fr)' : 'minmax(0,.9fr) minmax(0,1.05fr) minmax(0,1.3fr) minmax(0,.9fr)'};gap:10px;font-size:13px;font-weight:800;flex:none">${tc ? pill(l.theme, pd.tema) : pill(l.cls, pd.turma) + pill(l.level, pd.livro)}${pill(l.sch, pd.horario)}${pill(l.teacher, pd.professor)}${tc ? pill(l.date, ds.map((x) => x.toLocaleDateString('pt-BR')).join()) : ''}</div>
<table style="width:1063px;font-size:11px"><colgroup><col style="width:30px">${tc ? '<col style="width:80px">' : ''}<col style="width:${tc ? 423 : 265}px">${tc ? '<col style="width:250px"><col style="width:280px">' : '<col>'.repeat(ds.length)}${tc ? '' : '<col style="width:40px">'}</colgroup><thead style="color:${es ? R : '#fff'}"><tr style="height:24px"><th rowspan="2" style="${fx}">#</th>${tc ? `<th rowspan="2" style="${fx};font-size:13px">${es ? 'GANADOR' : 'WINNER'}</th>` : ''}<th rowspan="2" style="${fx};font-size:13px">${l.stu}</th>${tc ? `<th rowspan="2" style="${fx};font-size:13px">${l.cls}</th><th rowspan="2" style="${fx};font-size:13px">${l.teacher}</th>` : ''}${tc ? '' : ms.map(mes).join('')}${tc ? '' : `<th rowspan="2" style="${fx};padding:0">${l.abs}</th>`}</tr><tr style="height:${nd > 1 ? 28 : 24}px">${(tc ? [] : ds).map((x) => `<th style="background:${es ? claro[cor(x.getMonth())] : cor(x.getMonth()) ? '#fdecee' : '#eceefc'};color:${es ? R : `var(--${cor(x.getMonth()) ? 'c2' : 'c1'})`};padding:0;line-height:12px">${nd > 1 ? `<div style="font-size:8px;opacity:.75">${l.sig[x.getDay() - 1]}</div>` : ''}${String(x.getDate()).padStart(2, '0')}</th>`).join('')}</tr></thead><tbody>${g.map((n, i) => `<tr style="height:${es ? 48 : 47}px;background:${i % 2 ? (es ? claro[0] : '#eceefc') : '#fff'}"><td style="font-weight:800">${pi * 10 + i + 1}</td>${tc ? estrela : ''}${tc ? linTc('nome', n) + linTc('', '') + linTc('', '') : `<td class="nome">${esc(n)}</td>`}${(tc ? [] : ds).map((x) => `<td style="padding:0;color:${es ? '#d9a900' : '#8a90bd'};font-size:16px;background:${i % 2 ? (es ? claro[cor(x.getMonth())] : cor(x.getMonth()) ? '#fdecee' : '#eceefc') : '#fff'}">•</td>`).join('')}${tc ? '' : '<td></td>'}</tr>`).join('')}</tbody></table>
<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:700;border-top:4px solid ${es ? R : 'var(--c2)'};padding-top:8px"><div>${tc ? '' : l.leg}</div><div style="color:${es ? R : 'var(--c2)'}">${STAR(14, es ? R : 'var(--c2)')} ${frase}</div></div>`,
      );
      if (es)
        h =
          h.slice(0, h.lastIndexOf('class="pg"')) +
          h.slice(h.lastIndexOf('class="pg"')).replace('class="pg"', 'class="pg es"');
    }),
  );
  return h;
}
