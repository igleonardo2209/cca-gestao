import type { Avaliacao } from '../../materiais/modelos';

/** O que uma folha precisa para ser desenhada. Nada aqui vem da tela: dá para testar sem ela. */
export interface Pedido {
  doc: TipoFolha;
  lang: 'en' | 'es';
  periodo: Periodo;
  ano: number;
  /** Período das aulas, `aaaa-mm-dd`. */
  inicio: string;
  fim: string;
  /** Dias de aula, de 0 (segunda) a 5 (sábado). */
  idias: number[];
  /** Dias sem aula, `aaaa-mm-dd`. */
  semAula: string[];
  /** Datas de Thematic Class marcadas à mão, e as sugeridas que a pessoa tirou. */
  temas: string[];
  semTema: string[];
  /** Conversation Club. */
  data: string;
  tema: string;
  turma: string;
  livro: string;
  /** Vazia quando a turma ainda não tem livro ou o livro não tem avaliação. */
  avaliacao: Avaliacao | null;
  professor: string;
  horario: string;
  nomes: string[];
  materiais: { nome: string; quantidade: string; professor: string }[];
  pedidos: { aluno: string; livro: string; chegada: string; entrega: string }[];
  eventos: EventoFolha[];
  aula: FolhaDeAula;
}
export const TIPOS_FOLHA = ['p', 'tc', 'd', 'n', 'ng', 't', 'au', 'm', 'lv', 'cal'] as const;
export type TipoFolha = (typeof TIPOS_FOLHA)[number];
export const PERIODOS = ['s1', 's2', 'q1', 'q2', 'q3', 'q4', 'a'] as const;
export type Periodo = (typeof PERIODOS)[number];
export const FOLHAS_DE_AULA = ['tips', 'num', 'talk', 'draw'] as const;
export type FolhaDeAula = (typeof FOLHAS_DE_AULA)[number];
export interface EventoFolha {
  tipo: 'fe' | 're' | 'ev' | 'tc' | 'pr';
  nome: string;
  inicio: string;
  fim: string;
}

const EN = {
  p: ['ATTENDANCE LIST', 'CLASS ATTENDANCE'],
  d: ["TEACHER'S DIARY", 'CLASS RECORD'],
  n: ['GRADE SHEET', 'WRITTEN & ORAL TESTS'],
  t: ['THEMATIC CLASS', 'STUDENT EVALUATION'],
  m: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  teacher: 'Teacher',
  cls: 'Class',
  sch: 'Schedule',
  level: 'Book',
  days: 'Class days',
  stu: 'Student',
  abs: 'Abs',
  leg: 'P = Present · A = Absent · L = Late · J = Justified',
  col: ['Day/Month', 'Unit', 'Pages', 'WB sent', 'WB corrected', 'Worksheet', 'Observation'],
  tem: 'THEMATIC CLASS',
  test: 'Test',
  wr: 'WRITTEN',
  or: 'ORAL',
  avg: 'Average',
  theme: 'Theme',
  date: 'Date',
  year: 'School year',
  sem: ['First Semester', 'Second Semester'],
  full: 'Full year',
  dd: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
  qn: ['First Quarter', 'Second Quarter', 'Third Quarter', 'Fourth Quarter'],
  cls1: (dia: string) => `${dia} Class`,
  every: (dia?: string) => `Every ${dia ?? 'class'} counts. Keep flying high!`,
  sig: ['M', 'T', 'W', 'TH', 'F', 'S'],
  of: (periodo: string) => `${periodo} of`,
  lg: 'LANGUAGE',
  lang: 'English',
  and: ' AND ',
  unit: 'Unit',
  dys: 'Day(s)',
};
export type Textos = typeof EN;
const ES_TEXTOS: Textos = {
  p: ['LISTA DE ASISTENCIA', 'CONTROL DE ASISTENCIA'],
  d: ['DIARIO DEL PROFESOR', 'REGISTRO DE CLASES'],
  n: ['TABLA DE NOTAS', 'PRUEBAS ESCRITAS Y ORALES'],
  t: ['CLASE TEMÁTICA', 'EVALUACIÓN DEL ALUMNO'],
  m: [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
  ],
  teacher: 'Profesor',
  cls: 'Grupo',
  sch: 'Horario',
  level: 'Libro',
  days: 'Día de clase',
  stu: 'Alumno',
  abs: 'Fal',
  leg: 'P = Presente · A = Ausente · R = Retraso · J = Justificado',
  col: [
    'Día/Mes',
    'Unidad',
    'Páginas',
    'Cuaderno enviado',
    'Cuaderno corregido',
    'Hoja de trabajo',
    'Observaciones',
  ],
  tem: 'CLASE TEMÁTICA',
  test: 'Prueba',
  wr: 'ESCRITA',
  or: 'ORAL',
  avg: 'Promedio',
  theme: 'Tema',
  date: 'Fecha',
  year: 'Año lectivo',
  sem: ['Primer Semestre', 'Segundo Semestre'],
  full: 'Año completo',
  dd: ['LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO'],
  qn: ['Primer Trimestre', 'Segundo Trimestre', 'Tercer Trimestre', 'Cuarto Trimestre'],
  cls1: (dia) => `Clase de ${dia}`,
  every: (dia) => `¡Cada ${dia ? dia.toLowerCase() : 'clase'} cuenta! Sigue volando alto.`,
  sig: ['L', 'M', 'X', 'J', 'V', 'S'],
  of: (periodo) => periodo,
  lg: 'IDIOMA',
  lang: 'Español',
  and: ' Y ',
  unit: 'Unidad',
  dys: 'Día(s)',
};
/** O texto do papel segue o idioma do curso, não o da tela. Por isso não passa pela tradução. */
export const TEXTOS = { en: EN, es: ES_TEXTOS };

const LIMITES: Record<Periodo, [string, string]> = {
  s1: ['01-11', '07-31'],
  s2: ['08-02', '12-11'],
  q1: ['01-11', '03-31'],
  q2: ['04-01', '07-31'],
  q3: ['08-02', '09-30'],
  q4: ['10-01', '12-11'],
  a: ['01-11', '12-11'],
};
export const limitesDo = (periodo: Periodo, ano: number): [string, string] => {
  const [de, ate] = LIMITES[periodo];
  return [`${ano}-${de}`, `${ano}-${ate}`];
};

/** Todo texto digitado passa por aqui antes de entrar em uma folha. */
export const esc = (v: string | number): string =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
/** Meio-dia, para o fuso nunca mudar o dia. */
export const noDia = (iso: string): Date => new Date(`${iso}T12:00`);
const dois = (n: number) => String(n).padStart(2, '0');
export const dm = (d: Date): string => `${dois(d.getDate())}/${dois(d.getMonth() + 1)}`;
export const iso = (d: Date): string =>
  `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;

const MAX_DIAS = 800;
/** Os dias de aula do período, já sem feriados e recesso. */
export function datas(pd: Pedido): Date[] {
  if (pd.doc === 'tc') return pd.data ? [noDia(pd.data)] : [];
  if (!pd.inicio || !pd.fim) return [];
  const fora = new Set(pd.semAula);
  const dias: Date[] = [];
  const fim = noDia(pd.fim);
  for (let d = noDia(pd.inicio), i = 0; d <= fim && i < MAX_DIAS; d.setDate(d.getDate() + 1), i++)
    if (pd.idias.includes(d.getDay() - 1) && !fora.has(iso(d))) dias.push(new Date(d));
  return dias;
}

/** Meses com Thematic Class: fevereiro, abril, junho, setembro e novembro. */
const MESES_TEMATICOS = [1, 3, 5, 8, 10];
/** Em junho e novembro, a última aula não cai nos dias finais do mês. */
const ATE_DIA: Partial<Record<number, number>> = { 5: 27, 10: 27 };
/** A última aula de cada mês temático, trocada pela data que a pessoa marcou naquele mês. */
export function tematicas(pd: Pedido, ds: Date[]): Set<number> {
  const porMes = new Map<number, number>();
  for (const d of ds) {
    const mes = d.getMonth();
    if (MESES_TEMATICOS.includes(mes) && d.getDate() <= (ATE_DIA[mes] ?? 31))
      porMes.set(mes, d.getTime());
  }
  for (const t of pd.temas) porMes.delete(noDia(t).getMonth());
  const dias = new Set(porMes.values());
  for (const d of ds) {
    if (pd.temas.includes(iso(d))) dias.add(d.getTime());
    if (pd.semTema.includes(iso(d))) dias.delete(d.getTime());
  }
  return dias;
}

export function fatias<X>(lista: X[], n: number): X[][] {
  const r: X[][] = [];
  for (let i = 0; i < lista.length; i += n) r.push(lista.slice(i, i + n));
  return r.length ? r : [[]];
}
/** Os alunos em páginas, com linhas em branco até completar a primeira. */
export const paginasDeNomes = (nomes: string[], n: number): string[][] =>
  fatias(
    Array.from({ length: Math.max(n, nomes.length) }, (_, i) => nomes[i] ?? ''),
    n,
  );

interface Bloco {
  ds: Date[];
  rotulo: string;
}
/** Parte as datas em trimestres quando há mais de um dia por semana, para caberem na folha. */
export function blocos(pd: Pedido, l: Textos, ds: Date[]): Bloco[] {
  const p = pd.periodo;
  const umDia = pd.idias.length < 2;
  if (pd.doc === 'tc') return [{ ds, rotulo: '' }];
  if ((umDia && p !== 'a') || !ds.length)
    return [{ ds, rotulo: p === 'a' ? l.full : p[0] === 's' ? l.sem[+p[1] - 1] : l.qn[+p[1] - 1] }];
  const parte = (mes: number) =>
    umDia ? (mes < 7 ? 0 : 1) : mes < 3 ? 0 : mes < 7 ? 1 : mes < 9 ? 2 : 3;
  return [0, 1, 2, 3]
    .map((n) => ({
      ds: ds.filter((d) => parte(d.getMonth()) === n),
      rotulo: umDia ? l.sem[n] : l.qn[n],
    }))
    .filter((b) => b.ds.length);
}

export const STAR = (tamanho: number, cor: string): string =>
  `<svg width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:middle;flex:none"><path fill="${cor}" d="M12 1l3.1 7 7.6.7-5.8 5 1.7 7.5L12 17.3l-6.6 3.9 1.7-7.5-5.8-5 7.6-.7z"/></svg>`;
export const logo = (largura: number, altura: number): string =>
  `<img src="/marca/logo-gerador.png" alt="CCA English School" style="width:${largura}px;height:${altura}px;object-fit:contain">`;
export const folha = (margem: string, vao: number, miolo: string, centro = false): string =>
  `<section class="pg" style="padding:${margem};gap:${vao}px${centro ? ';justify-content:center' : ''}">${miolo}</section>`;
export const esPag = (html: string): string => html.replace(/class="pg"/g, 'class="pg es"');
/** Cores das folhas de espanhol. */
export const ES = {
  R: '#aa151b',
  Y: '#f1bf00',
  LR: '#fbdcde',
  ST: '#fdf2cc',
  BD: '#f6d766',
  DOT: '#d9a900',
};

export const topo = (pd: Pedido, l: Textos, [titulo, linha]: string[]): string =>
  `<div style="height:86px;flex:none;background:var(--c1);border-radius:16px;display:flex;align-items:center;justify-content:space-between;padding:0 16px;border-bottom:6px solid var(--c2)">${logo(180, 70)}<div style="text-align:center;color:#fff"><div style="font-family:'Alfa Slab One',serif;font-size:36px;line-height:42px;letter-spacing:3px">${titulo}</div><div style="font-size:11px;font-weight:700;letter-spacing:5px;color:#dfe1f5">${linha}</div></div><div style="width:180px;display:flex;justify-content:flex-end"><div style="background:#fff;border-radius:12px;padding:6px 20px;text-align:center"><div style="font-size:10px;font-weight:800;letter-spacing:2px;color:var(--c2);text-transform:uppercase">${l.year}</div><div style="font-family:'Alfa Slab One',serif;font-size:26px;line-height:30px;color:var(--c1)">${pd.ano}</div></div></div></div>`;
const corpoDoCampo = (n: number) => (n > 44 ? 8 : n > 30 ? 10 : n > 18 ? 11 : 14);
export const campo = (peso: number, rotulo: string, valor: string, quebra = false): string =>
  `<div style="flex:${peso};display:flex;align-items:center;height:36px;border:2px solid var(--c1);border-radius:10px;overflow:hidden;white-space:nowrap"><div style="align-self:stretch;display:flex;align-items:center;padding:0 12px;background:var(--c1);color:#fff;font-size:10px;font-weight:800;letter-spacing:1px;text-transform:uppercase">${rotulo}</div>${valor ? `<div style="flex:1;text-align:center;font-size:${quebra ? 14 : corpoDoCampo(valor.length)}px;${quebra ? 'white-space:normal;line-height:15px;' : ''}font-weight:800;overflow:hidden">${esc(valor)}</div>` : '<div style="flex:1;align-self:flex-end;margin:0 10px 9px;"></div>'}</div>`;
export const th = (texto: string, cor: 'c1' | 'c2' = 'c1'): string =>
  `<th style="background:var(--${cor});color:#fff;font-size:11px;line-height:13px">${texto}</th>`;
export const traco = (margem: number): string =>
  `<div style="border-bottom:1px solid #8a90bd;margin-bottom:${margem}px"></div>`;
/** A linha do nome: escrito por cima dela, ou em branco para preencher. */
export const linhaDoNome = (nome: string, margem = 6): string =>
  nome
    ? `<div style="border-bottom:1px solid #8a90bd;margin-bottom:${margem}px;line-height:18px">${esc(nome)}</div>`
    : traco(margem);
