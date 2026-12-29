import { Aula, MinhasAulas } from '../app/features/frequencia/modelos';
import {
  AulaPlanejada,
  PendenciasPlano,
  PlanoDaAula,
  segundaDe,
} from '../app/features/planejamento/modelos';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos } from './dados';

let b: Banco;
const chamar = <T = PlanoDaAula>(metodo: string, url: string, corpo: unknown = null) =>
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
const dados = (x = {}) => ({
  conteudo: 'Unidade 3',
  objetivos: '',
  atividades: '',
  material: 'Livro',
  vistos: 0,
  ...x,
});
const gravar = (turma: number, data: string, x = {}) =>
  chamar('PUT', `turmas/${turma}/planos/${data}`, dados(x));
const comentar = (url: string, pedeAjuste: boolean, texto = 'Ver isto') =>
  chamar('POST', `${url}/comentarios`, { texto, pedeAjuste });
const pendencias = () => chamar<PendenciasPlano>('GET', 'planejamento/pendencias');

// Quarta-feira. A turma 1 tem aula segunda e quarta.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-03-10T14:10:00'));
  b = bancoDeExemplos();
  entrar('professor');
});
afterEach(() => vi.useRealTimers());

describe('planejamento de aulas', () => {
  it('a semana começa na segunda, também no domingo e na virada do ano', () => {
    expect(['2027-03-08', '2027-03-10', '2027-03-14', '2028-01-01'].map(segundaDe)).toEqual([
      ...['2027-03-08', '2027-03-08', '2027-03-08', '2027-12-27'],
    ]);
  });

  it('professor planeja a próxima aula, e ela deixa de faltar', () => {
    const faltam = () => pendencias().faltam.find((f) => f.turmaId === 1)?.datas;
    expect(faltam()).toEqual(['2027-03-15']);
    expect(falha(() => gravar(1, '2027-03-15', { conteudo: '  ' }))).toBe('dados_invalidos');
    expect(gravar(1, '2027-03-15')).toMatchObject({
      situacao: 'REGISTRADO',
      plano: { conteudo: 'Unidade 3', por: 'Daniel Nunes', edicoes: [] },
      proxima: '2027-03-17',
    });
    expect(faltam()).toBeUndefined();
  });

  it('edição guarda o texto anterior; salvar sem mudar nada avisa', () => {
    gravar(1, '2027-03-15');
    expect(falha(() => gravar(1, '2027-03-15'))).toBe('plano_igual');
    gravar(1, '2027-03-15', { conteudo: 'Unidade 4' });
    const { plano } = gravar(1, '2027-03-15', { conteudo: 'Unidade 5', objetivos: 'Falar' });
    expect(plano!.edicoes.map((e) => e.antes)).toEqual([
      [
        { campo: 'conteudo', texto: 'Unidade 4' },
        { campo: 'objetivos', texto: '' },
      ],
      [{ campo: 'conteudo', texto: 'Unidade 3' }],
    ]);
  });

  it('coordenação comenta e pede ajuste; editar depois de ler o pedido o atende', () => {
    const url = 'turmas/1/planos/2027-03-15';
    gravar(1, '2027-03-15');
    expect(falha(() => comentar(url, true))).toBe('sem_permissao');
    entrar('coordenacao');
    expect(comentar(url, false).situacao).toBe('REGISTRADO');
    expect(comentar(url, true).situacao).toBe('AJUSTE_SOLICITADO');
    expect(falha(() => comentar(url, true, ' '))).toBe('dados_invalidos');
    expect(falha(() => gravar(1, '2027-03-15', { conteudo: 'x' }))).toBe('sem_permissao');
    expect(falha(() => comentar('turmas/1/planos/2027-03-17', false))).toBe('sem_plano');
    entrar('professor');
    expect(pendencias().ajustes.map((a) => [a.turmaId, a.data])).toContainEqual([1, '2027-03-15']);
    // Salvou sem ter visto o segundo comentário: o pedido continua em aberto.
    expect(gravar(1, '2027-03-15', { conteudo: 'A', vistos: 1 }).situacao).toBe(
      'AJUSTE_SOLICITADO',
    );
    expect(gravar(1, '2027-03-15', { conteudo: 'B', vistos: 2 }).situacao).toBe('AJUSTADO');
    expect(pendencias().ajustes.some((a) => a.turmaId === 1)).toBe(false);
  });

  it('cada um vê o que é seu: professor as próprias turmas, secretaria nada', () => {
    const semana = () =>
      chamar<AulaPlanejada[]>('GET', 'planejamento?de=2027-03-08&ate=2027-03-13').map(
        (a) => a.turmaId,
      );
    expect(new Set(semana())).toEqual(new Set([1, 2, 3]));
    expect(falha(() => chamar('GET', 'turmas/4/planos/2027-03-09'))).toBe('nao_encontrado');
    entrar('coordenacao');
    expect(new Set(semana()).size).toBeGreaterThan(3);
    expect(pendencias().faltam.some((f) => f.professor !== 'Daniel Nunes')).toBe(true);
    entrar('secretaria');
    expect(falha(semana)).toBe('sem_permissao');
    expect(falha(() => chamar('GET', 'turmas/1/planos/2027-03-15'))).toBe('sem_permissao');
    expect(chamar<Aula>('GET', 'turmas/1/aulas/2027-03-10').planejado).toBeNull();
  });

  it('o planejado aparece na aula e não entra no conteúdo ministrado', () => {
    const aula = chamar<Aula>('GET', 'turmas/1/aulas/2027-03-10');
    expect(aula.planejado!.conteudo).toContain('Unidade');
    expect(aula.conteudo).toBe('');
    expect(chamar<MinhasAulas>('GET', 'aulas/minhas').proxima!.planejada).toBe(true);
    b.planos = [];
    expect(chamar<MinhasAulas>('GET', 'aulas/minhas').proxima!.planejada).toBe(false);
  });

  it('substituto planeja só as aulas do período dele', () => {
    b.turmas[3].substituicoes.push({
      id: 99,
      substitutoId: 1,
      titularId: b.turmas[3].professorId,
      inicio: '2027-03-09',
      fim: '2027-03-11',
      motivo: 'Consulta',
      por: 'Lívia Rocha',
    });
    b.planos = b.planos.filter((p) => p.turmaId !== 4);
    expect(falha(() => gravar(4, '2027-03-11'))).toBe('aceitou');
    expect(falha(() => gravar(4, '2027-03-16'))).toBe('sem_permissao');
  });

  it('fora do ano letivo não se espera planejamento; período grande demais é recusado', () => {
    b.anos = b.anos.map((a) => ({ ...a, inicio: `${a.ano}-04-01` }));
    expect(pendencias().faltam).toEqual([]);
    expect(falha(() => gravar(1, '2027-03-15'))).toBe('nao_encontrado');
    expect(falha(() => chamar('GET', 'planejamento?de=2027-01-01&ate=2027-12-31'))).toBe(
      'dados_invalidos',
    );
    expect(falha(() => chamar('GET', 'planejamento'))).toBe('dados_invalidos');
  });
});

describe('sequências informadas pela escola', () => {
  it('Espacio Joven, Guess What e Global Changer seguem a ordem dada', () => {
    const apos = (nome: string): string[] => {
      const l = b.livros.find((x) => x.nome === nome)!;
      const p = b.livros.find((x) => x.id === l.proximoId);
      return [l.nome, ...(p ? apos(p.nome) : [])];
    };
    expect(apos('Espacio Joven A1')).toEqual(
      ['A1', 'A2.1', 'A2.2', 'B1.1', 'B1.2'].map((v) => `Espacio Joven ${v}`),
    );
    expect(apos('Guess What I')).toEqual(['I', 'II', 'III'].map((v) => `Guess What ${v}`));
    expect(apos('Global Changer Starter')).toEqual(
      ['Starter', 'I', 'II'].map((v) => `Global Changer ${v}`),
    );
  });
});
