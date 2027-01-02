import { blocos, datas, dm, ES, esc, esPag, folha, logo, Pedido, tematicas, Textos } from './base';

type Linha = { mes: number } | { x: Date };
/** Altura útil de uma página, e a mínima de cada linha: aula e título do mês. */
const ALTURA = 602;
const AULA = 16;
const MES = 14;
/** Junta as aulas sob o título do mês e quebra em páginas, sem deixar um mês sozinho no fim. */
function paginas(ds: Date[]): Linha[][] {
  const pgs: Linha[][] = [[]];
  let ocupado = 0;
  let mes = -1;
  const por = (linha: Linha, altura: number, precisa: number) => {
    if (ocupado + precisa > ALTURA) {
      pgs.push([]);
      ocupado = 0;
    }
    pgs[pgs.length - 1].push(linha);
    ocupado += altura;
  };
  for (const x of ds) {
    if (x.getMonth() !== mes) {
      mes = x.getMonth();
      por({ mes }, MES, MES + AULA);
    }
    por({ x }, AULA, AULA);
  }
  return pgs;
}

export function diario(pd: Pedido, l: Textos): string {
  const { idias } = pd,
    ds = datas(pd),
    tem = tematicas(pd, ds),
    nd = idias.length;
  let h = '';
  const linha = '<div style="border-bottom:1px solid #8a90bd;margin-bottom:3px"></div>',
    cel = `<td style="vertical-align:bottom;padding:0 6px">${linha}</td>`;
  const caixa = (f: number, r: string, v: string, fixo = false) =>
    `<div style="flex:${f};border:2px solid var(--c1);border-radius:10px;height:40px;padding:3px 10px;display:flex;flex-direction:column;overflow:hidden;white-space:nowrap;"><div style="font-size:10px;font-weight:800;text-transform:uppercase;text-align:center;color:var(--c2)">${r}</div>${fixo ? `<div style="text-align:center;margin-top:auto;margin-bottom:2px;min-height:16px;font-size:12px;font-weight:800;text-transform:uppercase">${v}</div>` : `<div style="text-align:center;margin-top:auto;margin-bottom:2px;font-size:12px;font-weight:700;min-height:16px">${esc(v)}</div>`}</div>`;
  blocos(pd, l, ds).forEach((b) => {
    paginas(b.ds).forEach((g) => {
      const nx = g.filter((r) => 'x' in r).length,
        nm = g.length - nx,
        alt = Math.min(22, Math.floor((606 - 14 * nm) / Math.max(1, nx)));
      h += folha(
        '20px 30px 8px',
        6,
        `<div style="height:72px;flex:none;background:var(--c1);color:#fff;border-radius:14px 14px 0 0;border-bottom:5px solid var(--c2);display:flex;justify-content:space-between;align-items:center;padding:0 22px 0 12px">${logo(165, 62)}<div style="font-family:'Alfa Slab One',serif;font-size:32px;letter-spacing:1px">${l.d[0]}</div><div style="text-align:right;width:165px"><div style="font-size:12px;font-weight:700">${l.of(b.rotulo)}</div><div style="font:400 26px 'Alfa Slab One',serif">${pd.ano}</div></div></div>
<div style="display:flex;gap:6px;flex:none">${caixa(1, l.lg, l.lang, true)}${caixa(1.5, l.level, pd.livro)}${caixa(2, l.teacher, pd.professor)}${caixa(1.7, l.days, idias.map((i) => l.dd[i]).join(l.and), true)}${caixa(1.4, l.cls, pd.turma)}${caixa(1.4, l.sch, pd.horario)}</div>
<table style="font-size:11px;width:1063px"><colgroup>${[120, 65, 140, 125, 135, 120, 358].map((w) => `<col style="width:${w}px">`).join('')}</colgroup><thead><tr style="height:26px">${l.col.map((c) => `<th style="background:var(--c1);color:#fff">${c}</th>`).join('')}</tr></thead><tbody>${g.map((r, i) => (!('x' in r) ? `<tr style="height:14px"><th colspan="7" style="background:var(--c2);color:#fff;font-size:9px;line-height:11px;padding:0;letter-spacing:4px">${l.m[r.mes]}</th></tr>` : tem.has(+r.x) ? `<tr style="height:${alt}px;background:#bcc6f2"><td style="font-weight:800;font-size:12px;background:var(--c1);color:#fff">${dm(r.x)}</td>${cel.repeat(5)}<td style="background:var(--c1);color:#fff;font-weight:800;font-size:12px;letter-spacing:3px">★ ${l.tem} ★</td></tr>` : `<tr style="height:${alt}px;background:${i % 2 ? '#eceefc' : '#fff'}"><td style="font-weight:800;font-size:12px">${dm(r.x)}</td>${cel.repeat(6)}</tr>`)).join('')}</tbody></table>`,
      );
    });
  });
  return h;
}
export function diarioES(pd: Pedido, l: Textos): string {
  const { idias } = pd,
    ds = datas(pd),
    tem = tematicas(pd, ds),
    nd = idias.length,
    { R, Y, LR, ST, DOT } = ES;
  let h = '';
  const linha = `<div style="border-bottom:1px solid ${DOT};margin-bottom:3px"></div>`,
    cel = `<td style="vertical-align:bottom;padding:0 7px">${linha}</td>`;
  const caixa = (f: number, r: string, v: string, fixo = false) =>
    `<div style="flex:${f};border:2px solid ${Y};border-radius:10px;height:40px;padding:3px 10px;display:flex;flex-direction:column;overflow:hidden;white-space:nowrap;"><div style="font-size:10px;font-weight:800;text-transform:uppercase;text-align:center">${r}</div>${fixo ? `<div style="text-align:center;margin-top:auto;margin-bottom:2px;min-height:16px;font-size:12px;font-weight:800;text-transform:uppercase">${v}</div>` : `<div style="text-align:center;margin-top:auto;margin-bottom:2px;font-size:12px;font-weight:700;min-height:16px">${esc(v)}</div>`}</div>`;
  blocos(pd, l, ds).forEach((b) => {
    paginas(b.ds).forEach((g) => {
      const nx = g.filter((r) => 'x' in r).length,
        nm = g.length - nx,
        alt = Math.min(32, Math.floor((604 - 15 * nm) / Math.max(1, nx)));
      let cor = -1,
        n = 0;
      const corpo = g
        .map((r) => {
          if (!('x' in r)) {
            cor++;
            n = 0;
            return `<tr style="height:15px"><th colspan="7" style="background:${R};color:#fff;font-size:9px;line-height:11px;padding:0;letter-spacing:4px">${l.m[r.mes]}</th></tr>`;
          }
          const t = tem.has(+r.x),
            bg = t ? Y : n++ % 2 ? '#fff' : cor % 2 ? ST : LR;
          return `<tr style="height:${alt}px;background:${bg}"><td style="font-weight:800;font-size:12px">${dm(r.x)}</td>${cel.repeat(t ? 5 : 6)}${t ? `<td style="font-weight:800;font-size:12px;letter-spacing:3px">★ ${l.tem} ★</td>` : ''}</tr>`;
        })
        .join('');
      h += folha(
        '20px 30px 8px',
        6,
        `<div style="height:72px;flex:none;background:${R};color:#fff;border-radius:14px;display:flex;justify-content:space-between;align-items:center;padding:0 22px 0 12px">${logo(165, 62)}<div style="font-family:'Alfa Slab One',serif;font-size:32px;letter-spacing:1px">${l.d[0]}</div><div style="text-align:right;width:165px"><div style="font-size:12px;font-weight:700">${l.of(b.rotulo)}</div><div style="font:400 26px 'Alfa Slab One',serif">${pd.ano}</div></div></div>
<div style="display:flex;gap:6px;flex:none">${caixa(1, l.lg, l.lang, true)}${caixa(1.5, l.level, pd.livro)}${caixa(2, l.teacher, pd.professor)}${caixa(1.7, l.days, idias.map((i) => l.dd[i]).join(l.and), true)}${caixa(1.4, l.cls, pd.turma)}${caixa(1.4, l.sch, pd.horario)}</div>
<table style="font-size:11px;width:1063px"><colgroup>${[120, 65, 140, 125, 135, 120, 358].map((w) => `<col style="width:${w}px">`).join('')}</colgroup><thead><tr style="height:30px">${l.col.map((c) => `<th style="background:${Y};white-space:normal;line-height:13px">${c}</th>`).join('')}</tr></thead><tbody>${corpo}</tbody></table>`,
      );
    });
  });
  return esPag(h);
}
