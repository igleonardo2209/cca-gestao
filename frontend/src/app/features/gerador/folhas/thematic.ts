import {
  campo,
  ES,
  esc,
  esPag,
  folha,
  logo,
  paginasDeNomes,
  Pedido,
  Textos,
  topo,
  traco,
} from './base';

export function avaliacao(pd: Pedido, l: Textos): string {
  const { nomes, idias } = pd,
    es = pd.lang === 'es',
    bl = 'border-left:3px solid var(--c1);';
  const tx = es
    ? {
        sub: 'EVALUACIÓN ANUAL DEL ALUMNO',
        day: 'Día(s)',
        ct: ['EXP', 'SEG', 'CRE', 'PRE'],
        tot: 'TOTAL',
        year: 'TOTAL<br>ANUAL',
        pd: 'FECHA DE PRESENTACIÓN',
        leg: [
          ['EXP', 'Expresión oral'],
          ['SEG', 'Seguridad'],
          ['CRE', 'Creatividad'],
          ['PRE', 'Presentación'],
        ],
        r: 'CADA CRITERIO VALE 5 PUNTOS',
        t: 'Hasta 20 por clase · 100 en el año',
      }
    : {
        sub: 'ANNUAL STUDENT EVALUATION',
        day: 'Day(s)',
        ct: ['SPK', 'CON', 'CRE', 'NEA'],
        tot: 'TOTAL',
        year: 'YEAR<br>TOTAL',
        pd: 'PRESENTATION DATE',
        leg: [
          ['SPK', 'Speaking (fala em inglês)'],
          ['CON', 'Confidence (desenvoltura)'],
          ['CRE', 'Creativity (criatividade)'],
          ['NEA', 'Neatness (capricho)'],
        ],
        r: 'CADA CRITÉRIO VALE 5 PONTOS',
        t: 'Até 20 por aula · 100 no ano',
      };
  const meses = [1, 3, 5, 8, 10],
    h = (extra = '', st = 'c1') =>
      `background:var(--${st});color:#fff;font-size:10px;padding:0;${extra}`;
  const top = topo(pd, l, [l.t[0], tx.sub]);
  const dias = idias.map((i) => l.dd[i]).join(l.and);
  const cel = (st = '') => `<td style="vertical-align:bottom;padding:0 4px;${st}">${traco(5)}</td>`;
  return paginasDeNomes(nomes, 10)
    .map((g, pi) =>
      folha(
        '20px 30px 8px',
        6,
        top +
          `<div style="display:flex;gap:8px;flex:none">${campo(1.6, l.teacher, pd.professor)}${campo(1.4, l.cls, pd.turma)}${campo(1.7, l.level, pd.livro)}${campo(2, tx.day, dias)}</div>
<table style="font-size:11px;width:1063px"><colgroup><col style="width:24px"><col style="width:263px">${'<col style="width:28px"><col style="width:28px"><col style="width:28px"><col style="width:28px"><col style="width:34px">'.repeat(5)}<col style="width:46px"></colgroup><thead><tr style="height:24px"><th rowspan="3" style="${h()}">#</th><th rowspan="3" style="${h()}">${l.stu}</th>${meses.map((m, i) => `<th colspan="5" style="${h(bl + 'letter-spacing:2px', i % 2 ? 'c1' : 'c2')}">${l.m[m]}</th>`).join('')}<th rowspan="3" style="${h(bl, 'c2')}">${tx.year}</th></tr><tr style="height:30px">${`<th colspan="5" style="${bl}text-align:left;vertical-align:bottom;padding:0 6px 4px;font-size:9px;color:var(--c2)"><div style="display:flex;align-items:flex-end;gap:4px">${l.theme}:<div style="flex:1;border-bottom:1px solid #8a90bd"></div></div></th>`.repeat(5)}</tr><tr style="height:22px">${meses.map(() => tx.ct.map((c, i) => `<th style="font-size:9px;padding:0;background:#eceefc;${i ? '' : bl}">${c}</th>`).join('') + `<th style="font-size:9px;padding:0;background:#fdecee;color:var(--c2)">${tx.tot}</th>`).join('')}</tr></thead><tbody>${g.map((n, i) => `<tr style="height:46px;background:${i % 2 ? '#fff' : '#eceefc'}"><td style="font-weight:800;padding:0">${pi * 10 + i + 1}</td><td class="nome" style="vertical-align:bottom;padding:0 4px">${n ? `<div style="margin-bottom:6px">${esc(n)}</div>` : traco(5)}</td>${meses.map(() => cel(bl) + cel() + cel() + cel() + cel('background:#fdecee;')).join('')}${cel(bl + 'background:#fdecee;')}</tr>`).join('')}<tr style="height:40px"><th colspan="2" style="background:var(--c1);color:#fff;font-size:10px;letter-spacing:1px;text-align:right;padding:0 10px">${tx.pd}</th>${`<td colspan="5" style="${bl}font-size:12px;font-weight:700;color:#5b6090;padding:0">____/____/${pd.ano}</td>`.repeat(5)}<td style="${bl}background:#fdecee"></td></tr></tbody></table>
<div style="display:flex;justify-content:space-between;font-size:10px;font-weight:700;padding:0 4px;flex:none"><div>${tx.leg.map(([a, b]) => `<b style="font-weight:800">${a}</b> ${b}`).join(' · ')}</div><div><span style="color:var(--c2);font-weight:800">${tx.r}</span> · <b style="font-weight:800">TOTAL</b> ${tx.t}</div></div>`,
        true,
      ),
    )
    .join('');
}
export function avaliacaoES(pd: Pedido, l: Textos): string {
  const { nomes, idias } = pd,
    { R, Y, LR, ST, DOT } = ES,
    bl = `border-left:3px solid ${Y};`;
  const ct = ['HAB', 'DES', 'CRE', 'ESM'],
    meses = [1, 3, 5, 8, 10];
  const linha = (m: number) =>
    `<div style="border-bottom:1px solid ${DOT};margin-bottom:${m}px"></div>`;
  const caixa = (f: number, r: string, v: string) =>
    `<div style="flex:${f};display:flex;align-items:center;height:40px;border:2px solid ${Y};border-radius:10px;overflow:hidden;white-space:nowrap"><div style="align-self:stretch;display:flex;align-items:center;padding:0 12px;background:${Y};font-size:10px;font-weight:800;letter-spacing:1px;text-transform:uppercase">${r}</div>${v ? `<div style="flex:1;text-align:center;font-size:${String(v).length > 30 ? 10 : String(v).length > 18 ? 11 : 14}px;font-weight:800;overflow:hidden">${esc(v)}</div>` : `<div style="flex:1;align-self:flex-end;margin:0 10px 9px;"></div>`}</div>`;
  const top = `<div style="height:86px;flex:none;background:${R};border-radius:16px;border-bottom:6px solid ${Y};display:flex;align-items:center;justify-content:space-between;padding:0 16px">${logo(180, 70)}<div style="text-align:center;color:#fff"><div style="font-family:'Alfa Slab One',serif;font-size:36px;line-height:42px;letter-spacing:3px">CLASE TEMÁTICA</div><div style="font-size:11px;font-weight:700;letter-spacing:5px">EVALUACIÓN ANUAL DEL ALUMNO</div></div><div style="width:180px;display:flex;justify-content:flex-end"><div style="background:#fff;border-radius:12px;padding:6px 20px;text-align:center;color:${R}"><div style="font-size:10px;font-weight:800;letter-spacing:2px">AÑO ESCOLAR</div><div style="font-family:'Alfa Slab One',serif;font-size:26px;line-height:30px">${pd.ano}</div></div></div></div>`;
  const dias = idias.map((i) => l.dd[i]).join(l.and);
  const cel = (st = '') => `<td style="vertical-align:bottom;padding:0 4px;${st}">${linha(5)}</td>`;
  const fixo = `background:${R};color:#fff;font-size:11px;padding:0;`;
  return esPag(
    paginasDeNomes(nomes, 10)
      .map((g, pi) =>
        folha(
          '20px 30px 8px',
          6,
          top +
            `<div style="display:flex;gap:8px;flex:none">${caixa(1.6, l.teacher, pd.professor)}${caixa(1.4, l.cls, pd.turma)}${caixa(1.7, l.level, pd.livro)}${caixa(2, 'Día(s)', dias)}</div>
<table style="font-size:11px;width:1063px"><colgroup><col style="width:24px"><col style="width:263px">${'<col style="width:28px"><col style="width:28px"><col style="width:28px"><col style="width:28px"><col style="width:34px">'.repeat(5)}<col style="width:46px"></colgroup><thead><tr style="height:24px"><th rowspan="3" style="${fixo}">#</th><th rowspan="3" style="${fixo}">${l.stu}</th>${meses.map((m, i) => `<th colspan="5" style="${bl}font-size:10px;padding:0;letter-spacing:2px;background:${i % 2 ? Y : R};color:${i % 2 ? R : '#fff'}">${l.m[m]}</th>`).join('')}<th rowspan="3" style="${fixo}${bl}white-space:normal">TOTAL AÑO</th></tr><tr style="height:30px">${`<th colspan="5" style="${bl}vertical-align:bottom;padding:0 6px 4px;font-size:9px"><div style="display:flex;align-items:flex-end;gap:4px">TEMA:<div style="flex:1;border-bottom:1px solid ${DOT}"></div></div></th>`.repeat(5)}</tr><tr style="height:22px">${meses.map(() => ct.map((c, i) => `<th style="font-size:9px;padding:0;background:${ST};${i ? '' : bl}">${c}</th>`).join('') + `<th style="font-size:9px;padding:0;background:${LR}">TOTAL</th>`).join('')}</tr></thead><tbody>${g
              .map((n, i) => {
                const tinta = i % 2 ? '' : `background:${LR};`;
                return `<tr style="height:47px;background:${i % 2 ? '#fff' : ST}"><td style="font-weight:800;padding:0;${tinta}">${pi * 10 + i + 1}</td><td class="nome" style="vertical-align:bottom;padding:0 4px;${tinta}">${n ? `<div style="margin-bottom:6px">${esc(n)}</div>` : linha(5)}</td>${meses.map(() => cel(bl) + cel() + cel() + cel() + cel(`background:${LR};`)).join('')}${cel(bl + `background:${LR};`)}</tr>`;
              })
              .join(
                '',
              )}<tr style="height:40px"><th colspan="2" style="background:${Y};font-size:10px;letter-spacing:1px;text-align:right;padding:0 10px">FECHA DE PRESENTACIÓN</th>${`<td colspan="5" style="${bl}font-size:12px;font-weight:700;color:${DOT};padding:0">____/____/${pd.ano}</td>`.repeat(5)}<td style="${bl}background:${LR}"></td></tr></tbody></table>
<div style="display:flex;justify-content:space-between;font-size:10px;font-weight:700;padding:0 4px;flex:none"><div><b>HAB</b> Habla (se expresa en español) · <b>DES</b> Desenvoltura · <b>CRE</b> Creatividad · <b>ESM</b> Esmero</div><div><b>CADA CRITERIO VALE 5 PUNTOS</b> · <b>TOTAL</b> Hasta 20 por clase · 100 en el año</div></div>`,
          true,
        ),
      )
      .join(''),
  );
}
