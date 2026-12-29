import { esc, logo, Pedido } from './base';

export function materiais(pd: Pedido): string {
  const es = pd.lang === 'es',
    C = 'var(--c1)',
    V = 'var(--c2)';
  const L = es
    ? {
        t: 'MATERIALES',
        s: 'SOLICITUD DE LOS PROFESORES',
        prof: 'Profesor',
        turma: 'Grupo',
        data: 'Fecha',
        mat: 'Material',
        qtd: 'Cant.',
        obs: 'Profesor',
        ok: 'Entregado',
        coord: 'Coordinadora',
      }
    : {
        t: 'MATERIALS',
        s: 'REQUESTED BY TEACHERS',
        prof: 'Teacher',
        turma: 'Class',
        data: 'Date',
        mat: 'Material',
        qtd: 'Qty.',
        obs: 'Teacher',
        ok: 'Delivered',
        coord: 'Coordinator',
      };
  const linha = '<span style="display:block;border-bottom:1px solid #9a9ec4;height:14px"></span>';
  const POR = 27,
    pags = Math.max(1, Math.ceil(pd.materiais.length / POR));
  return Array.from(
    { length: pags },
    (_, p) => `<section class="pg retrato" style="padding:28px 30px 24px;gap:14px">
<div style="background:${C};border-radius:16px;border-bottom:6px solid ${V};height:100px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 22px 0 16px;color:#fff">${logo(190, 82)}<div style="text-align:right"><div style="font:400 28px/1.1 'Alfa Slab One',serif">${L.t}</div><div style="font-size:11px;font-weight:800;letter-spacing:3px;margin-top:5px">${L.s}</div></div></div>
<table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px;flex:none"><colgroup><col style="width:34px"><col><col style="width:54px"><col style="width:190px"><col style="width:84px"></colgroup>
<tr style="background:${C};color:#fff;height:30px;font-size:10.5px;text-transform:uppercase;letter-spacing:.6px"><th>#</th><th style="text-align:left;padding-left:8px">${L.mat}</th><th>${L.qtd}</th><th>${L.obs}</th><th>${L.ok}</th></tr>
${Array.from({ length: POR }, (_, i) => {
  const n = p * POR + i,
    m = pd.materiais[n],
    b = 'border:1px solid #b9bcd6';
  return `<tr style="height:30px;background:${i % 2 ? '#f1f2fa' : '#fff'}"><td style="${b};text-align:center;color:#5b6090">${n + 1}</td><td style="${b};text-align:left;padding:0 8px;font-weight:600;overflow:hidden;white-space:nowrap">${m ? esc(m.nome) : linha}</td><td style="${b};text-align:center;font-weight:700">${m && m.quantidade ? esc(m.quantidade) : linha}</td><td style="${b};text-align:left;padding:0 8px;font-weight:700;overflow:hidden;white-space:nowrap">${m && m.professor ? esc(m.professor) : linha}</td><td style="${b};text-align:center"><span style="display:inline-block;width:13px;height:13px;border:1.6px solid ${C};border-radius:3px;vertical-align:middle"></span></td></tr>`;
}).join('')}</table>
<div style="margin:auto auto 0;width:300px;border-top:1.5px solid ${C};padding-top:4px;font-size:11px;font-weight:700;text-align:center">${L.coord}</div>
<div style="border-top:4px solid ${V}"></div>
</section>`,
  ).join('');
}
export function livros(pd: Pedido): string {
  const es = pd.lang === 'es',
    C = 'var(--c1)',
    V = 'var(--c2)';
  const L = es
    ? {
        t: 'SOLICITUD DE LIBROS',
        s: 'CONTROL DE PEDIDOS',
        al: 'Alumno',
        li: 'Libro solicitado',
        ch: 'Fecha de llegada',
        en: 'Fecha de entrega',
        as: 'Firma del alumno',
        et: 'Firma de quien entregó',
      }
    : {
        t: 'BOOK REQUESTS',
        s: 'ORDER CONTROL',
        al: 'Student',
        li: 'Requested book',
        ch: 'Arrival date',
        en: 'Delivery date',
        as: "Student's signature",
        et: "Deliverer's signature",
      };
  const POR = 20,
    pags = Math.max(1, Math.ceil(pd.pedidos.length / POR)),
    b = 'border:1px solid #b9bcd6';
  const linha = '<span style="display:block;border-bottom:1px solid #9a9ec4;height:12px"></span>';
  const quando = (v?: string) =>
    v
      ? esc(v.split('-').reverse().join('/'))
      : '<span style="color:#9a9ec4">____/____/______</span>';
  return Array.from(
    { length: pags },
    (_, p) => `<section class="pg" style="padding:24px 30px 20px;gap:14px">
<div style="background:${C};border-radius:16px;border-bottom:6px solid ${V};height:90px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 22px 0 16px;color:#fff">${logo(180, 76)}<div style="text-align:right"><div style="font:400 28px/1.1 'Alfa Slab One',serif">${L.t}</div><div style="font-size:11px;font-weight:800;letter-spacing:3px;margin-top:5px">${L.s}</div></div></div>
<table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px;flex:none"><colgroup><col style="width:36px"><col style="width:220px"><col style="width:170px"><col style="width:100px"><col style="width:100px"><col><col></colgroup>
<tr style="background:${C};color:#fff;height:36px;font-size:10px;text-transform:uppercase;letter-spacing:.5px"><th>#</th><th>${L.al}</th><th>${L.li}</th><th style="white-space:normal;line-height:13px;padding:0 6px">${L.ch}</th><th style="white-space:normal;line-height:13px;padding:0 6px">${L.en}</th><th>${L.as}</th><th>${L.et}</th></tr>
${Array.from({ length: POR }, (_, i) => {
  const n = p * POR + i,
    l = pd.pedidos[n];
  return `<tr style="height:29px;background:${i % 2 ? '#f1f2fa' : '#fff'}"><td style="${b};text-align:center;color:#5b6090">${n + 1}</td><td style="${b};text-align:left;padding:0 8px;font-weight:700;overflow:hidden;white-space:nowrap">${l ? esc(l.aluno) : linha}</td><td style="${b};text-align:left;padding:0 8px;overflow:hidden;white-space:nowrap">${l ? esc(l.livro) : linha}</td><td style="${b};text-align:center">${quando(l?.chegada)}</td><td style="${b};text-align:center">${quando(l?.entrega)}</td><td style="${b};vertical-align:bottom;padding:0 10px 6px">${linha}</td><td style="${b};vertical-align:bottom;padding:0 10px 6px">${linha}</td></tr>`;
}).join('')}</table>
<div style="margin-top:auto;border-top:4px solid ${V}"></div>
</section>`,
  ).join('');
}
const FER_PT = [
  'Ano Novo',
  'Carnaval (segunda)',
  'Carnaval (terça)',
  'Sexta-feira Santa',
  'Tiradentes e Aniversário de Brasília',
  'Dia do Trabalho',
  'Corpus Christi',
  'Independência',
  'N. Sra. Aparecida',
  'Finados',
  'Proclamação da República',
  'Consciência Negra',
  'Dia do Evangélico (DF)',
  'Natal',
];
