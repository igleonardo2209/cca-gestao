import {
  Andamento,
  AndamentoDaTurma,
  intervalos,
  juntar,
  Paginas,
} from '../app/features/andamento/modelos';
import { Aula } from '../app/features/frequencia/modelos';
import { responder } from './api-simulada';
import { Banco, bancoInicial } from './dados';

let b: Banco;
const chamar = <T = AndamentoDaTurma>(metodo: string, url: string, corpo: unknown = null) =>
  responder(b, metodo, `/api/${url}`, corpo) as T;
const entrar = (conta: string) =>
  chamar('POST', 'sessao', { email: `${conta}@demo.example`, senha: 'demo-cca-2027' });
const falha = (acao: () => unknown): string => {
  try {
    acao();
  } catch (e) {
    return (e as { codigo?: string }).codigo ?? String(e);
  }
  return 'aceitou';
};
/** Registra uma aula da turma 1 com estas páginas. */
const aula = (data: string, paginas: Paginas | null) =>
  chamar<Aula>('POST', `turmas/1/aulas/${data}`, {
    presencas: [1, 7, 13, 19].map((alunoId) => ({
      alunoId,
      situacao: 'PRESENTE',
      justificativa: '',
    })),
    conteudo: '',
    atividades: '',
    observacao: '',
    tarefa: '',
    paginas,
  });
const ver = () => chamar('GET', 'turmas/1/andamento');
const meta = (paginas: unknown, turma = 1) => chamar('PUT', `turmas/${turma}/meta`, { paginas });

// Quarta-feira. A turma 1 tem aula segunda e quarta e usa o Interchange Intro.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-03-10T14:10:00'));
  b = bancoInicial();
  b.aulas = [];
  b.turmas[0].metaPaginas = null;
  b.livros[0].paginas = 100;
  entrar('professor');
});
afterEach(() => vi.useRealTimers());

it('junta trechos repetidos, sobrepostos e vizinhos', () => {
  const t = [
    { de: 5, ate: 8 },
    { de: 1, ate: 4 },
    { de: 7, ate: 10 },
    { de: 20, ate: 20 },
  ];
  expect(intervalos(juntar(t))).toBe('1–10, 20');
});

it('soma o que foi feito, o que falta, a média e as páginas puladas', () => {
  expect(ver()).toMatchObject({ feitas: 0, faltam: 100, media: null, previsao: null });
  aula('2027-03-03', { de: 1, ate: 6 });
  // Revisou duas páginas, que não contam de novo.
  aula('2027-03-08', { de: 5, ate: 10 });
  aula('2027-03-10', { de: 13, ate: 14 });
  expect(ver()).toMatchObject({
    feitas: 12,
    faltam: 88,
    percentual: 12,
    media: 4,
    trechos: [
      { de: 1, ate: 10 },
      { de: 13, ate: 14 },
    ],
    puladas: [{ de: 11, ate: 12 }],
  });
  expect(ver().aulas.map((a) => a.quantidade)).toEqual([2, 6, 6]);
});

it('aula sem páginas não derruba a média', () => {
  aula('2027-03-03', { de: 1, ate: 6 });
  aula('2027-03-08', null);
  expect(ver().media).toBe(6);
});

it('previsão conta só dias de aula e pula feriado', () => {
  aula('2027-03-08', { de: 1, ate: 90 });
  meta(5);
  b.aulas[0].paginas = { de: 1, ate: 5 };
  // 95 páginas a 5 por aula.
  expect(ver().previsao!.aulas).toBe(19);
  b.livros[0].paginas = 15;
  // Duas aulas: hoje, ainda não dada, e segunda.
  expect(ver().previsao).toEqual({ aulas: 2, data: '2027-03-15' });
  b.eventos.push({ ...b.eventos[0], id: 99, inicio: '2027-03-15', fim: '2027-03-15' });
  expect(ver().previsao!.data).toBe('2027-03-17');
  aula('2027-03-10', { de: 6, ate: 15 });
  expect(ver()).toMatchObject({ faltam: 0, percentual: 100, previsao: null });
});

it('sem páginas registradas, a previsão usa a meta', () => {
  meta(50);
  expect(ver().previsao).toEqual({ aulas: 2, data: '2027-03-15' });
});

it('livro sem total cadastrado mostra só o que foi feito', () => {
  b.livros[0].paginas = null;
  aula('2027-03-10', { de: 1, ate: 4 });
  expect(ver()).toMatchObject({ total: null, feitas: 4, faltam: null, previsao: null });
});

it('meta: professor da turma, coordenação e direção definem; secretaria não', () => {
  aula('2027-03-10', { de: 1, ate: 4 });
  expect(meta(5)).toMatchObject({ meta: 5, ritmo: 'ABAIXO', podeMudarMeta: true });
  expect(meta(4).ritmo).toBe('NA_META');
  expect(falha(() => meta(3, 4))).toBe('nao_encontrado');
  for (const ruim of [0, 1.5, 101, '3']) expect(falha(() => meta(ruim))).toBe('dados_invalidos');
  entrar('coordenacao');
  expect(meta(3, 4).meta).toBe(3);
  entrar('direcao');
  expect(meta(null).ritmo).toBeNull();
  expect(b.turmas[0].movimentos.map((m) => m.tipo).slice(-3)).toEqual([
    'META',
    'META',
    'META_REMOVIDA',
  ]);
  entrar('secretaria');
  expect(ver().podeMudarMeta).toBe(false);
  expect(falha(() => meta(3))).toBe('sem_permissao');
});

it('recusa página fora do livro ou em ordem errada, sem registrar a aula', () => {
  for (const p of [
    { de: 5, ate: 4 },
    { de: 0, ate: 4 },
    { de: 99, ate: 101 },
    { de: 1.5, ate: 4 },
  ])
    expect(falha(() => aula('2027-03-10', p))).toBe('dados_invalidos');
  expect(b.aulas).toEqual([]);
});

it('a aula sugere continuar de onde parou, e corrigir as páginas refaz a conta', () => {
  aula('2027-03-08', { de: 1, ate: 6 });
  const hoje = chamar<Aula>('GET', 'turmas/1/aulas/2027-03-10');
  expect(hoje.livroPaginas).toEqual({ total: 100, ultima: 6, proxima: 7, meta: null });
  chamar('PUT', 'turmas/1/aulas/2027-03-08/conteudo', {
    conteudo: '',
    atividades: '',
    observacao: '',
    tarefa: '',
    paginas: { de: 1, ate: 3 },
  });
  expect(ver().feitas).toBe(3);
});

it('no livro novo a contagem recomeça', () => {
  aula('2027-03-10', { de: 1, ate: 6 });
  b.turmas[0].ciclo = 2;
  expect(ver().feitas).toBe(0);
});

it('lista só as turmas ativas ao alcance da pessoa', () => {
  const nomes = () => chamar<Andamento[]>('GET', 'andamento').map((a) => a.nome);
  expect(nomes()).toEqual(['Interchange 1 Noite', 'Interchange 2 Tarde', 'Intro Tarde']);
  entrar('direcao');
  expect(nomes()).toHaveLength(6);
});
