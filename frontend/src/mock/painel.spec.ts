import {
  AlunoEmRisco,
  Aniversariante,
  DadosGraficos,
  IdGrafico,
  Painel,
} from '../app/features/painel/modelos';
import { PainelFrequencia } from '../app/features/frequencia/modelos';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos } from './dados';

let b: Banco;
const chamar = <T>(metodo: string, url: string, corpo: unknown = null) =>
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
const painel = () => chamar<Painel>('GET', 'painel');
const graficos = (q = '') => chamar<DadosGraficos>('GET', `painel/graficos${q}`);
const serie = (id: IdGrafico, q = '') =>
  graficos(q).series[id].map((p) => [p.nome, p.valor && Math.round(p.valor)]);
const riscos = (q = '') => chamar<AlunoEmRisco[]>('GET', `riscos${q}`);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-03-10T14:10:00'));
  b = bancoDeExemplos();
  // Os testes avançam meses: a troca periódica de senha tem os próprios testes.
  b.configuracao.seguranca.senhaValidade = 0;
  entrar('direcao');
});
afterEach(() => vi.useRealTimers());

describe('dashboard', () => {
  it('números da escola e, para o professor, só das turmas dele', () => {
    expect(painel().numeros).toMatchObject({ ativos: 22, inativos: 1, desistentes: 1, turmas: 6 });
    expect(painel().lotacao).toMatchObject([
      { nome: 'Jordânia', alunos: 2, capacidade: 2, lotacao: 'LOTADA' },
      { nome: 'Colômbia', alunos: 4, capacidade: 5, lotacao: 'QUASE' },
    ]);
    entrar('professor');
    const p = painel();
    expect(p.numeros).toMatchObject({ ativos: 9, turmas: 3 });
    expect(p.atividades.every((a) => a.rota[0] !== '/alunos')).toBe(true);
    expect(p.turmas.every((t) => t.professor === 'Daniel Nunes')).toBe(true);
  });

  it('compara com o fim do mês passado', () => {
    expect(painel().numeros.mesPassado).toEqual({ ativos: 22, turmas: 6 });
    // Um aluno a menos hoje não muda como o mês passado terminou.
    chamar('POST', 'alunos/2/situacao', { situacao: 'DESISTENTE' });
    const n = painel().numeros;
    expect([n.ativos, n.mesPassado.ativos]).toEqual([21, 22]);
    vi.setSystemTime(new Date('2027-04-02T14:10:00'));
    entrar('direcao');
    expect(painel().numeros.mesPassado.ativos).toBe(21);
  });

  it('gráficos respeitam filtros e o alcance de quem vê', () => {
    expect(serie('turmas')[0]).toEqual(['Colômbia', 4]);
    expect(serie('ocupacao')[0]).toEqual(['Jordânia', 100]);
    expect(serie('turmas', '?idioma=Espanhol')).toEqual([['Peru', 4]]);
    expect(serie('idiomas', '?turma=2')).toEqual([['Inglês', 2]]);
    expect(serie('medias', '?professor=3').map((p) => p[0])).toEqual(['Itália']);
    expect(graficos()).toMatchObject({ mediaMinima: 60, limiteFrequencia: 70 });
    expect(falha(() => graficos('?periodo=9'))).toBe('dados_invalidos');
    entrar('professor');
    expect(serie('turmas', '?professor=3')).toEqual([]);
    expect(serie('turmas')).toHaveLength(3);
  });

  it('séries de tempo: por semana até 90 dias, por mês no ano', () => {
    const f = graficos('?periodo=30');
    expect(f.intervalo).toBe('semana');
    expect(f.series.frequencia.map((p) => p.nome)).toEqual([
      ...['2027-02-09', '2027-02-15', '2027-02-22', '2027-03-01', '2027-03-08'],
    ]);
    expect(serie('evolucao', '?periodo=ano').map((p) => p[0])).toEqual([
      ...['2027-01-01', '2027-02-01', '2027-03-01'],
    ]);
    expect(graficos().series.evolucao.map((p) => p.nome)[0]).toBe('2026-10-01');
    expect(graficos('?periodo=365').series.evolucao).toHaveLength(13);
  });

  it('a evolução refaz a situação de cada data pelo histórico', () => {
    const em = (mes: string) =>
      serie('evolucao', '?periodo=365').find((p) => p[0] === `${mes}-01`)![1] as number;
    expect(em('2027-03')).toBe(22);
    // Em novembro de 2026 saíram dois; em fevereiro de 2027 entraram os alunos novos.
    expect(em('2026-10') - em('2026-11')).toBe(2);
    expect(em('2027-02')).toBeGreaterThan(em('2027-01'));
    chamar('POST', 'alunos/1/situacao', { situacao: 'INATIVO' });
    expect(em('2027-03')).toBe(21);
    expect(em('2027-02')).toBe(22);
  });

  it('aprovação só conta livros fechados no período', () => {
    b.resultados = b.resultados.filter((r) => r.turmaId === 0);
    expect(serie('aprovacao')).toEqual([]);
    const r = { turmaId: 1, em: '2027-03-01T12:00:00.000Z' };
    b.resultados.push(
      ...([
        { ...r, resultado: 'APROVADO' },
        { ...r, resultado: 'REPROVADO' },
        { ...r, resultado: 'APROVADO' },
        { ...r, resultado: 'APROVADO', em: '2026-06-01T12:00:00.000Z' },
      ] as Banco['resultados']),
    );
    expect(serie('aprovacao')).toEqual([
      ['APROVADO', 2],
      ['REPROVADO', 1],
    ]);
    expect(serie('aprovacao', '?turma=2')).toEqual([]);
  });
});

describe('alunos em risco', () => {
  const motivos = (aluno: number) => riscos(`?aluno=${aluno}`)[0]?.motivos ?? [];

  it('junta recuperação e frequência, com os mesmos números das outras telas', () => {
    expect(motivos(7)).toEqual(expect.arrayContaining(['REPROVACAO', 'FREQUENCIA']));
    expect(motivos(20)).toEqual([]);
    const f = chamar<PainelFrequencia>('GET', 'frequencia').alunos.filter((a) => a.alerta);
    expect(
      riscos()
        .filter((a) => a.motivos.includes('FREQUENCIA'))
        .map((a) => a.alunoId)
        .sort(),
    ).toEqual(f.map((a) => a.id).sort());
  });

  it('pendente é a nota que a turma tem e o aluno não; critério sem nota de ninguém não conta', () => {
    expect(riscos().some((a) => a.motivos.includes('PENDENTES'))).toBe(false);
    b.notas = b.notas.filter(
      (n) =>
        !(n.alunoId === 20 && n.avaliacaoId === b.notas.find((x) => x.alunoId === 20)!.avaliacaoId),
    );
    expect(riscos('?aluno=20')[0]).toMatchObject({ motivos: ['PENDENTES'], pendentes: 1 });
  });

  it('média baixa e baixo desempenho em mais de uma avaliação', () => {
    b.notas
      .filter((n) => n.alunoId === 20)
      .forEach((n) => (n.tentativas = [{ valor: 5, data: '2027-03-01' }]));
    expect(motivos(20)).toEqual(expect.arrayContaining(['REPROVACAO', 'MEDIA', 'BAIXO']));
  });

  it('professor só vê os próprios alunos', () => {
    entrar('professor');
    expect(new Set(riscos().map((a) => a.professor))).toEqual(new Set(['Daniel Nunes']));
    expect(riscos('?turma=5')).toEqual([]);
  });
});

describe('aniversariantes', () => {
  const doMes = (mes: number) => chamar<Aniversariante[]>('GET', `aniversariantes?mes=${mes}`);

  it('mostra dia e grupo, sem o ano, e só quem o cargo pode ver', () => {
    const jan = doMes(1);
    expect(new Set(jan.map((a) => a.tipo))).toEqual(
      new Set(['alunos', 'professores', 'funcionarios']),
    );
    expect(JSON.stringify(jan)).not.toMatch(/(19|20)\d\d/);
    // João Vítor está ativo; Heitor (inativo) e Nicolas (desistente) não aparecem.
    expect([doMes(8), doMes(2)].flat().map((a) => a.nome)).not.toContain('Heitor Campos');
    expect(falha(() => doMes(13))).toBe('dados_invalidos');
    entrar('coordenacao');
    expect(doMes(1).some((a) => a.tipo === 'funcionarios')).toBe(false);
    entrar('professor');
    expect(new Set(doMes(1).map((a) => a.tipo))).toEqual(new Set(['alunos']));
  });

  it('quem nasceu em 29 de fevereiro é lembrado no dia 28 em ano comum', () => {
    b.alunos[0].nascimento = '2008-02-29';
    const hoje = () =>
      doMes(2)
        .filter((a) => a.hoje)
        .map((a) => a.id);
    vi.setSystemTime(new Date('2027-02-28T10:00:00'));
    expect(hoje()).toContain(1);
    vi.setSystemTime(new Date('2028-02-28T10:00:00'));
    expect(hoje()).not.toContain(1);
    vi.setSystemTime(new Date('2028-02-29T10:00:00'));
    expect(hoje()).toContain(1);
  });
});

describe('preferências do dashboard', () => {
  const meu = { itens: [{ id: 'ativos', tamanho: 'P' }], atalhos: ['alunos'] };

  it('são de cada pessoa e podem voltar ao padrão', () => {
    expect(painel().preferencias).toBeNull();
    chamar('PUT', 'painel/preferencias', meu);
    expect(painel().preferencias).toEqual(meu);
    entrar('professor');
    expect(painel().preferencias).toBeNull();
    entrar('direcao');
    chamar('DELETE', 'painel/preferencias');
    expect(painel().preferencias).toBeNull();
  });

  it('recusa item repetido ou tamanho que não existe', () => {
    const enviar = (x: object) =>
      falha(() => chamar('PUT', 'painel/preferencias', { ...meu, ...x }));
    expect(enviar({ itens: [...meu.itens, ...meu.itens] })).toBe('dados_invalidos');
    expect(enviar({ itens: [{ id: 'ativos', tamanho: 'X' }] })).toBe('dados_invalidos');
    expect(enviar({ atalhos: ['a b'] })).toBe('dados_invalidos');
  });
});
