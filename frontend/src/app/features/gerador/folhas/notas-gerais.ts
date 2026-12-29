import { criteriosNaProva } from '../../materiais/modelos';
import { esc, esPag, folha, paginasDeNomes, Pedido, Textos, th, topo, traco } from './base';
import { colunas, identificacao, provasDaFolha } from './colunas';

/** Nome do critério no idioma da folha. Critério que a escola criar sai com o nome dela. */
const NOMES: [RegExp, string, string][] = [
  [/escrita/i, 'WRITTEN', 'ESCRITA'],
  [/oral/i, 'ORAL', 'ORAL'],
  [/thematic/i, 'THEMATIC CLASS', 'CLASE TEMÁTICA'],
  [/workbook|libro de ejercicios/i, 'WORKBOOK', 'CUADERNO'],
  [/participa/i, 'PARTICIPATION', 'PARTICIPACIÓN'],
  [/comportamento/i, 'BEHAVIOR', 'COMPORTAMIENTO'],
  [/atividade extra/i, 'EXTRA ACTIVITY', 'ACTIVIDAD EXTRA'],
];
const nomeDoCriterio = (nome: string, es: boolean): string => {
  const achado = NOMES.find(([r]) => r.test(nome));
  return achado ? achado[es ? 2 : 1] : esc(nome.toUpperCase());
};
const SEM_LIVRO = {
  en: ['Escrita', 'Oral', 'Thematic', 'Workbook', 'Participação'],
  es: ['Escrita', 'Thematic', 'Workbook', 'Participação'],
};
const ALUNOS = 5;
/** Altura de cada aluno na folha, repartida entre os critérios e o total. */
const ALTURA = 115.8;

/** Todos os critérios de cada prova, com o valor máximo que está no cadastro do livro. */
export function notasGerais(pd: Pedido, l: Textos): string {
  const es = pd.lang === 'es';
  const a = pd.avaliacao;
  const provas = provasDaFolha(pd);
  const criterios = a ? a.criterios.map((c) => c.nome) : SEM_LIVRO[pd.lang];
  const valores = provas.map((_, n) => (a ? criteriosNaProva(a, n).map((c) => c.pontos) : []));
  const linhas = criterios.length + 1;
  const muitas = provas.length > 10;
  const nota = (maximo: number | undefined, estilo: string) =>
    `<td style="vertical-align:bottom;padding:0 ${muitas ? 3 : 6}px 2px;${estilo}"><div style="border-bottom:1px solid #8a90bd;text-align:right;padding-right:2px;height:14px;font-size:11px;line-height:14px;font-weight:800;color:${es ? '#7a1016' : '#14175c'};white-space:nowrap">${maximo ? `/${String(maximo).replace('.', ',')}` : ''}</div></td>`;
  const linha = (nome: string, numero: number, k: number, fundo: string) => {
    const total = k === criterios.length;
    const borda = k ? '' : 'border-top:3px solid var(--c1);';
    const abre = k
      ? ''
      : `<td rowspan="${linhas}" style="font-weight:800;font-size:13px;${borda}">${numero}</td><td rowspan="${linhas}" class="nome" style="vertical-align:middle;${borda}">${nome ? `<div style="border-bottom:1px solid #8a90bd;line-height:18px">${esc(nome)}</div>` : traco(0)}</td>`;
    const cor = total ? '#fff;background:var(--c2)' : `var(--${k % 2 ? 'c2' : 'c1'})`;
    const celulas = provas
      .map((_, n) =>
        total
          ? nota(a ? 100 : undefined, `${borda}background:#fdecee`)
          : nota(valores[n][k], borda),
      )
      .join('');
    return `<tr style="height:${(ALTURA / linhas).toFixed(2)}px;background:${fundo}">${abre}<td style="font-weight:800;font-size:9.5px;letter-spacing:1px;white-space:nowrap;color:${cor};${borda}">${total ? 'TOTAL' : nomeDoCriterio(criterios[k], es)}</td>${celulas}</tr>`;
  };
  const titulo = es
    ? ['NOTAS GENERALES', 'TABLA POR CRITERIO']
    : ['GENERAL GRADE SHEET', 'GRADES BY CRITERIA'];
  const largura = es ? [36, 303, 130] : muitas ? [36, 197, 110] : [36, 211, 112];
  const html = paginasDeNomes(pd.nomes, ALUNOS)
    .map((nomes, pagina) =>
      folha(
        '20px 30px 8px',
        6,
        `${topo(pd, l, titulo)}${identificacao(pd, l)}<table style="font-size:11px;width:1063px"><colgroup>${colunas(largura, provas.length)}</colgroup><thead><tr style="height:30px">${th('#')}${th(l.stu)}${th(es ? 'Criterio' : 'Criteria')}${provas.map((p) => th(`${l.unit} ${p}`)).join('')}</tr></thead><tbody>${nomes
          .map((n, i) =>
            Array.from({ length: linhas }, (_, k) =>
              linha(n, pagina * ALUNOS + i + 1, k, i % 2 ? '#fff' : es ? '#fdf2cc' : '#eceefc'),
            ).join(''),
          )
          .join('')}</tbody></table>`,
        true,
      ),
    )
    .join('');
  return es ? esPag(html).replace(/#8a90bd/g, '#d9a900') : html;
}
