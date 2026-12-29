import {
  ES,
  esc,
  folha,
  linhaDoNome,
  logo,
  paginasDeNomes,
  Pedido,
  Textos,
  th,
  topo,
  traco,
} from './base';
import { colunas, diasDe, identificacao, provasDaFolha } from './colunas';

const temCriterio = (pd: Pedido, nome: RegExp): boolean =>
  !pd.avaliacao || pd.avaliacao.criterios.some((c) => nome.test(c.nome));
/** Livro avaliado só por critérios, sem prova: esta folha não serve para ele. */
export const semProva = (pd: Pedido): boolean => !temCriterio(pd, /escrita|oral/i);

const LINHAS = 10;
/** Provas escritas e orais, uma coluna por prova do livro. */
export function notas(pd: Pedido, l: Textos): string {
  const provas = provasDaFolha(pd);
  const oral = temCriterio(pd, /oral/i);
  const muitas = provas.length > 10;
  const largura = muitas
    ? colunas([36, 235, 70], provas.length, [74])
    : colunas([36, 247, 84], provas.length, [80]);
  const linha = 'border-top:3px solid var(--c1);';
  const vazia = (estilo: string) =>
    `<td style="vertical-align:bottom;padding:0 ${muitas ? 4 : 7}px;${estilo}">${traco(6)}</td>`;
  const media = (estilo: string) =>
    `<td style="vertical-align:bottom;padding:0 7px;background:#fdecee;${estilo}">${traco(6)}</td>`;
  const prova = (texto: string, estilo: string) =>
    `<td style="font-weight:800;font-size:10px;letter-spacing:1px;${estilo}">${texto}</td>${vazia(estilo.includes('border-top') ? linha : '').repeat(provas.length)}${media(estilo.includes('border-top') ? linha : '')}`;
  const aluno = (nome: string, numero: number, fundo: string) => {
    const junta = oral ? 'rowspan="2"' : '';
    const abre = `<td ${junta} style="font-weight:800;font-size:13px;${linha}">${numero}</td><td ${junta} class="nome" style="vertical-align:bottom;${linha}">${linhaDoNome(nome)}</td>`;
    const escrita = `<tr style="height:${oral ? 28 : 56}px;background:${fundo}">${abre}${prova(l.wr, linha)}</tr>`;
    return oral
      ? `${escrita}<tr style="height:28px;background:${fundo}">${prova(l.or, 'color:var(--c2)')}</tr>`
      : escrita;
  };
  const titulo = oral ? l.n : [l.n[0], 'WRITTEN TESTS'];
  return paginasDeNomes(pd.nomes, LINHAS)
    .map((nomes, pagina) =>
      folha(
        '20px 30px 8px',
        6,
        `${topo(pd, l, titulo)}${identificacao(pd, l)}<table style="font-size:11px;width:1063px"><colgroup>${largura}</colgroup><thead><tr style="height:30px">${th('#')}${th(l.stu)}${th(l.test)}${provas.map((p) => th(`${l.unit} ${p}`)).join('')}${th(l.avg, 'c2')}</tr></thead><tbody>${nomes.map((n, i) => aluno(n, pagina * LINHAS + i + 1, i % 2 ? '#fff' : '#eceefc')).join('')}</tbody></table>`,
        true,
      ),
    )
    .join('');
}

/** A mesma folha para os livros de espanhol, com uma linha por aluno. */
export function notasEspanhol(pd: Pedido, l: Textos): string {
  const { R, Y, LR, ST, BD, DOT } = ES;
  const provas = provasDaFolha(pd);
  const linha = `<div style="border-bottom:1px solid ${DOT};margin-bottom:8px"></div>`;
  const caixa = (peso: number, rotulo: string, valor: string) =>
    `<div style="flex:${peso};display:flex;align-items:center;height:40px;border:2px solid ${Y};border-radius:10px;overflow:hidden;white-space:nowrap"><div style="align-self:stretch;display:flex;align-items:center;padding:0 14px;background:${Y};color:${R};font-size:10px;font-weight:800;letter-spacing:1px">${rotulo}</div>${valor ? `<div style="flex:1;text-align:center;font-size:14px;white-space:normal;line-height:15px;font-weight:800;color:${R};overflow:hidden">${esc(valor)}</div>` : '<div style="flex:1;align-self:flex-end;margin:0 10px 10px;"></div>'}</div>`;
  const cabeca = (texto: string, fundo: string, cor: string) =>
    `<th style="background:${fundo};color:${cor};font-size:11px;border-color:${BD}">${texto}</th>`;
  const borda = `border-color:${BD};border-top:3px solid ${Y};`;
  const vazia = (estilo = '') =>
    `<td style="vertical-align:bottom;padding:0 7px;${borda}${estilo}">${linha}</td>`;
  const aluno = (nome: string, numero: number, par: boolean) => {
    const fundo = par ? LR : '#fff';
    const escrito = nome
      ? `<div style="border-bottom:1px solid ${DOT};margin-bottom:8px;line-height:18px">${esc(nome)}</div>`
      : linha;
    return `<tr style="height:55px;background:${par ? ST : '#fff'}"><td style="font-weight:800;font-size:13px;color:${R};${borda}background:${fundo}">${numero}</td><td class="nome" style="vertical-align:bottom;color:${R};${borda}background:${fundo}">${escrito}</td>${vazia().repeat(provas.length)}${vazia(`background:${LR};`)}</tr>`;
  };
  const topoEspanhol = `<div style="height:86px;flex:none;background:${R};border-radius:16px;border-bottom:6px solid ${Y};display:flex;align-items:center;justify-content:space-between;padding:0 16px">${logo(180, 70)}<div style="text-align:center;color:#fff"><div style="font-family:'Alfa Slab One',serif;font-size:36px;line-height:42px;letter-spacing:3px">TABLA DE NOTAS</div><div style="font-size:11px;font-weight:700;letter-spacing:5px">EXÁMENES ESCRITOS Y ORALES</div></div><div style="width:180px;display:flex;justify-content:flex-end"><div style="background:#fff;border-radius:12px;padding:6px 20px;text-align:center;color:${R}"><div style="font-size:10px;font-weight:800;letter-spacing:2px">AÑO ESCOLAR</div><div style="font-family:'Alfa Slab One',serif;font-size:26px;line-height:30px">${pd.ano}</div></div></div></div>`;
  return paginasDeNomes(pd.nomes, LINHAS)
    .map((nomes, pagina) =>
      folha(
        '20px 30px 8px',
        6,
        `${topoEspanhol}<div style="display:flex;gap:8px;flex:none">${caixa(1.5, 'GRUPO', pd.turma)}${caixa(2.1, 'LIBRO', pd.livro)}${caixa(1.7, 'PROFESOR', pd.professor)}${caixa(2.7, 'DÍA(S)', diasDe(pd, l))}</div><table style="font-size:11px;width:1063px"><colgroup>${colunas([36, 323], provas.length, [110])}</colgroup><thead><tr style="height:30px">${cabeca('#', R, '#fff')}${cabeca('ALUMNO', R, '#fff')}${provas.map((p) => cabeca(`UNIDAD ${p}`, Y, R)).join('')}${cabeca('PROMEDIO', R, '#fff')}</tr></thead><tbody>${nomes.map((n, i) => aluno(n, pagina * LINHAS + i + 1, i % 2 === 0)).join('')}</tbody></table>`,
        true,
      ),
    )
    .join('');
}
