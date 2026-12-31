import { describe, expect, it } from 'vitest';
import type { Avaliacao } from '../materiais/modelos';
import { desenhar, emPe } from './folhas';
import { datas, FOLHAS_DE_AULA, iso, Pedido, tematicas, TIPOS_FOLHA } from './folhas/base';
import { semProva } from './folhas/notas';
import { diasDaTurma, diasDosEventos, horarioDaTurma, pausas, periodoAtual } from './preencher';

const criterio = (nome: string, pontos: number) => ({ nome, pontos, minimo: null });
const avaliacao = (unidades: number, unidadesPorProva: number, ...c: [string, number][]) =>
  ({
    versao: 1,
    unidades,
    unidadesPorProva,
    mediaMinima: 60,
    criterios: c.map(([nome, pontos]) => criterio(nome, pontos)),
  }) as Avaliacao;
const pedido = (p: Partial<Pedido> = {}): Pedido => ({
  doc: 'p',
  lang: 'en',
  periodo: 's1',
  ano: 2027,
  inicio: '2027-01-11',
  fim: '2027-07-31',
  idias: [0, 2],
  semAula: [],
  temas: [],
  semTema: [],
  data: '2027-03-06',
  tema: '',
  turma: 'NEVADA',
  livro: 'INTERCHANGE 1',
  avaliacao: null,
  professor: 'AMANDA',
  horario: '19:00 - 20:30',
  nomes: [],
  materiais: [],
  pedidos: [],
  eventos: [],
  aula: 'tips',
  ...p,
});
const contar = (html: string, parte: string) => html.split(parte).length - 1;

describe('folhas do gerador', () => {
  it('nada do que se digita vira HTML', () => {
    const mau = '"onclick="alert(1)" \'onclick=\'alert(1)\' <img src=x onerror=alert(1)>';
    const pagina = document.implementation.createHTMLDocument('');
    for (const lang of ['en', 'es'] as const)
      for (const doc of TIPOS_FOLHA)
        for (const aula of FOLHAS_DE_AULA) {
          const html = desenhar(
            pedido({
              doc,
              lang,
              aula,
              tema: mau,
              turma: mau,
              livro: mau,
              professor: mau,
              horario: mau,
              nomes: [mau],
              avaliacao: avaliacao(4, 2, [mau, 100]),
              materiais: [{ nome: mau, quantidade: mau, professor: mau }],
              pedidos: [{ aluno: mau, livro: mau, chegada: mau, entrega: mau }],
              eventos: [{ tipo: 'ev', nome: mau, inicio: '2027-03-01', fim: '2027-03-01' }],
            }),
          );
          pagina.body.innerHTML = html;
          const estranhos = [...pagina.body.querySelectorAll('*')].filter(
            (e) =>
              /^(script|iframe|object|embed|link|base|form)$/i.test(e.tagName) ||
              e.getAttribute('src') === 'x' ||
              [...e.attributes].some((a) => /^on/i.test(a.name)),
          );
          expect(estranhos, `${doc} ${lang}`).toEqual([]);
          expect(pagina.body.textContent, `${doc} ${lang}`).not.toContain('undefined');
        }
  });

  it('dias de aula pulam as datas sem aula e param no fim do período', () => {
    const pd = pedido({ inicio: '2027-02-01', fim: '2027-02-15', semAula: ['2027-02-08'] });
    expect(datas(pd).map(iso)).toEqual(['2027-02-01', '2027-02-03', '2027-02-10', '2027-02-15']);
    expect(datas(pedido({ inicio: '', fim: '' }))).toEqual([]);
  });

  it('Thematic Class: última aula do mês, até dia 27 em junho e novembro, com ajuste à mão', () => {
    const dias = (p: Partial<Pedido> = {}) => {
      const pd = pedido(p);
      return [...tematicas(pd, datas(pd))].map((t) => iso(new Date(t))).sort();
    };
    expect(dias()).toEqual(['2027-02-24', '2027-04-28', '2027-06-23']);
    expect(dias({ temas: ['2027-04-26'], semTema: ['2027-02-24'] })).toEqual([
      '2027-04-26',
      '2027-06-23',
    ]);
  });

  it('notas gerais usam os critérios e valores do cadastro do livro', () => {
    const html = desenhar(
      pedido({
        doc: 'ng',
        avaliacao: avaliacao(
          9,
          1,
          ['Participação', 20],
          ['Comportamento', 40],
          ['Workbook', 30],
          ['Atividade extra', 10],
        ),
      }),
    );
    for (const x of ['BEHAVIOR', 'EXTRA ACTIVITY', 'Unit 9', '/40', '/100'])
      expect(html).toContain(x);
    expect(html).not.toContain('ORAL');
    // Cinco alunos em branco, nove provas.
    expect(contar(html, '/40')).toBe(45);
  });

  it('tabela de notas: sem linha oral quando o livro não tem prova oral', () => {
    const escrita = avaliacao(8, 1, ['Prova escrita', 60], ['Workbook', 40]);
    const html = desenhar(pedido({ doc: 'n', avaliacao: escrita }));
    expect(html).toContain('Unit 8');
    expect(html).not.toContain('>ORAL<');
    expect(semProva(pedido({ avaliacao: escrita }))).toBe(false);
    expect(semProva(pedido({ avaliacao: avaliacao(9, 1, ['Workbook', 100]) }))).toBe(true);
  });

  it('mais alunos do que linhas abre outra página, com a numeração em sequência', () => {
    const nomes = Array.from({ length: 12 }, (_, i) => `Aluno ${i + 1}`);
    const html = desenhar(pedido({ doc: 'n', nomes }));
    expect(contar(html, '<section class="pg')).toBe(2);
    expect(html).toContain('Aluno 12');
  });

  it('só materiais e folhas de apoio são em pé', () => {
    const deitadas = TIPOS_FOLHA.filter((doc) => !emPe({ doc, aula: 'tips' }));
    expect(deitadas).toEqual(['p', 'tc', 'd', 'n', 'ng', 't', 'lv', 'cal']);
    expect(emPe({ doc: 'au', aula: 'draw' })).toBe(false);
  });
});

describe('preenchimento automático', () => {
  it('escolhe o período que se está preparando', () => {
    expect(periodoAtual('2027-07-31')).toEqual({ ano: 2027, periodo: 's1' });
    expect(periodoAtual('2027-08-01')).toEqual({ ano: 2027, periodo: 's2' });
    expect(periodoAtual('2027-12-12')).toEqual({ ano: 2028, periodo: 's1' });
  });
  it('dias e horário vêm da turma, sem repetir', () => {
    const t = {
      horarios: [
        { dia: 3, inicio: '19:00', fim: '20:30' },
        { dia: 1, inicio: '19:00', fim: '20:30' },
        { dia: 7, inicio: '08:00', fim: '09:00' },
      ],
    } as Parameters<typeof diasDaTurma>[0];
    expect(diasDaTurma(t)).toEqual([0, 2]);
    expect(horarioDaTurma(t)).toBe('19:00 - 20:30 / 08:00 - 09:00');
  });
  it('feriado e recesso contam só dentro do período', () => {
    const eventos = [
      { tipo: 're' as const, nome: 'Recesso', inicio: '2027-07-30', fim: '2027-08-02' },
      { tipo: 'ev' as const, nome: 'Festa', inicio: '2027-07-01', fim: '2027-07-01' },
    ];
    const achadas = pausas(eventos, '2027-01-01', '2027-07-31');
    expect(achadas.map((e) => e.nome)).toEqual(['Recesso']);
    expect(diasDosEventos(achadas, '2027-01-01', '2027-07-31')).toEqual([
      '2027-07-30',
      '2027-07-31',
    ]);
  });
});
