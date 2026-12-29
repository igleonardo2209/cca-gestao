import {
  DadosEvento,
  Evento,
  intervalo,
  porDia,
  somarMeses,
} from '../app/features/calendario/modelos';
import { MinhasAulas } from '../app/features/frequencia/modelos';
import { Painel } from '../app/features/painel/modelos';
import { AulaPlanejada } from '../app/features/planejamento/modelos';
import { Anexo } from '../app/shared/anexos.service';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos } from './dados';

let b: Banco;
const chamar = <T = Evento>(metodo: string, url: string, corpo: unknown = null) =>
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
const dados = (x: Partial<DadosEvento> = {}): DadosEvento => ({
  tipo: 'OUTRO',
  titulo: 'Teste',
  descricao: '',
  inicio: '2027-03-15',
  fim: '2027-03-15',
  horaInicio: '',
  horaFim: '',
  turmaIds: [],
  anexoIds: [],
  ...x,
});
const criar = (x: Partial<DadosEvento> = {}) => chamar('POST', 'eventos', dados(x));
const listar = (de = '2027-03-01', ate = '2027-03-31') =>
  chamar<Evento[]>('GET', `calendario?de=${de}&ate=${ate}`);
const titulos = (l: Evento[]) => l.map((e) => e.titulo);

// Quarta-feira, 14h10. A turma 1 tem aula segunda e quarta.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-03-10T14:10:00'));
  b = bancoDeExemplos();
  entrar('secretaria');
});
afterEach(() => vi.useRealTimers());

describe('eventos', () => {
  it('cria, muda e exclui; o excluído sai das telas e fica no banco', () => {
    const e = criar({ titulo: '  Feira do livro ', turmaIds: [1, 1, 3] });
    expect(e).toMatchObject({ titulo: 'Feira do livro', geral: false, por: 'Lívia Rocha' });
    expect(e.turmas.map((t) => t.id)).toEqual([1, 3]);
    expect(chamar('PUT', `eventos/${e.id}`, dados({ titulo: 'Outra' })).geral).toBe(true);
    chamar('DELETE', `eventos/${e.id}`);
    expect(falha(() => chamar('GET', `eventos/${e.id}`))).toBe('nao_encontrado');
    expect(titulos(listar())).not.toContain('Outra');
    expect(b.eventos.find((x) => x.id === e.id)?.excluido?.por).toBe('Lívia Rocha');
  });

  it.each([
    ['sem título', { titulo: '  ' }],
    ['fim antes do início', { fim: '2027-03-14' }],
    ['data inexistente', { fim: '2027-02-30' }],
    ['só uma hora', { horaInicio: '10:00' }],
    ['hora final antes no mesmo dia', { horaInicio: '10:00', horaFim: '09:00' }],
    ['feriado com hora', { tipo: 'FERIADO' as const, horaInicio: '10:00', horaFim: '11:00' }],
    ['tipo do ano letivo', { tipo: 'INICIO_ANO' as const }],
    ['turma inexistente', { turmaIds: [99] }],
    ['anexo que não existe', { anexoIds: [5] }],
  ])('recusa %s', (_, x) => {
    const antes = b.eventos.length;
    expect(falha(() => criar(x))).toBe('dados_invalidos');
    expect(b.eventos.length).toBe(antes);
  });

  it('evento de vários dias aceita hora final menor que a inicial', () => {
    expect(criar({ fim: '2027-03-16', horaInicio: '18:00', horaFim: '09:00' }).id).toBeTruthy();
  });

  it('professor vê os gerais e os das próprias turmas, e não edita', () => {
    const [geral, dele, outra] = [[], [1, 5], [5]].map((turmaIds, i) =>
      criar({ titulo: `E${i}`, turmaIds }),
    );
    entrar('professor');
    const vistos = listar();
    expect(titulos(vistos)).toEqual(expect.arrayContaining(['E0', 'E1']));
    expect(titulos(vistos)).not.toContain('E2');
    // Do evento de duas turmas, só aparece a dele.
    expect(chamar('GET', `eventos/${dele.id}`).turmas.map((t) => t.id)).toEqual([1]);
    expect(falha(() => chamar('GET', `eventos/${outra.id}`))).toBe('nao_encontrado');
    expect(falha(() => criar())).toBe('sem_permissao');
    expect(falha(() => chamar('DELETE', `eventos/${geral.id}`))).toBe('sem_permissao');
  });

  it('início e fim do ano letivo vêm do cadastro de anos', () => {
    expect(listar('2027-12-31', '2027-12-31')).toMatchObject([{ tipo: 'FIM_ANO', id: null }]);
    expect(listar('2027-12-25', '2027-12-25')).toMatchObject([{ titulo: 'Natal' }]);
  });
});

describe('dias sem aula', () => {
  const proxima = () => chamar<MinhasAulas>('GET', 'aulas/minhas').proxima;
  const planejar = (de: string, ate: string) =>
    chamar<AulaPlanejada[]>('GET', `planejamento?de=${de}&ate=${ate}`);

  it('feriado geral tira a aula da próxima aula e do planejamento', () => {
    criar({ tipo: 'FERIADO', inicio: '2027-03-11', fim: '2027-03-16' });
    entrar('coordenacao');
    expect(planejar('2027-03-11', '2027-03-16').filter((a) => a.situacao === 'FALTA')).toEqual([]);
    expect(planejar('2027-03-17', '2027-03-17').length).toBeGreaterThan(0);
  });

  it('recesso de uma turma não tira a aula das outras', () => {
    const antes = () => planejar('2027-03-15', '2027-03-15').map((a) => a.turmaId);
    entrar('coordenacao');
    expect(antes()).toEqual(expect.arrayContaining([1, 3]));
    const e = criar({ tipo: 'RECESSO', turmaIds: [1] });
    expect(antes()).not.toContain(1);
    expect(antes()).toContain(3);
    chamar('DELETE', `eventos/${e.id}`);
    expect(antes()).toContain(1);
  });

  it('hoje como feriado leva "sua próxima aula" para outro dia', () => {
    entrar('professor');
    expect(proxima()?.data).toBe('2027-03-10');
    entrar('direcao');
    criar({ tipo: 'FERIADO', inicio: '2027-03-10', fim: '2027-03-10' });
    entrar('professor');
    expect(proxima()?.data).toBe('2027-03-11');
  });
});

describe('anexos', () => {
  const enviar = (nome = 'aviso.pdf') =>
    chamar<Anexo>('POST', 'arquivos', {
      nome,
      tamanho: 4,
      conteudo: 'data:application/pdf;base64,JVBERi0xLjc=',
    });

  it('abre para quem vê o evento e só para quem enviou enquanto não é salvo', () => {
    const a = enviar();
    entrar('direcao');
    expect(falha(() => chamar('GET', `arquivos/${a.id}`))).toBe('nao_encontrado');
    expect(falha(() => criar({ anexoIds: [a.id] }))).toBe('dados_invalidos');
    entrar('secretaria');
    const e = criar({ turmaIds: [5], anexoIds: [a.id] });
    expect(e.anexos).toEqual([{ id: a.id, nome: 'aviso.pdf', tamanho: 4 }]);
    entrar('direcao');
    expect(chamar<string>('GET', `arquivos/${a.id}`)).toMatch(/^data:/);
    // Quem edita mantém o anexo enviado por outra pessoa.
    expect(
      chamar('PUT', `eventos/${e.id}`, dados({ turmaIds: [5], anexoIds: [a.id] })).anexos,
    ).toHaveLength(1);
    entrar('professor');
    expect(falha(() => chamar('GET', `arquivos/${a.id}`))).toBe('nao_encontrado');
  });

  it('recusa tipo não aceito e descarta envio antigo sem uso', () => {
    expect(falha(() => enviar('programa.exe'))).toBe('arquivo_tipo');
    const usado = enviar();
    criar({ anexoIds: [usado.id] });
    enviar('solto.pdf');
    vi.setSystemTime(new Date('2027-03-12T14:10:00'));
    enviar('novo.pdf');
    expect(b.arquivos.map((a) => a.nome)).toEqual(['aviso.pdf', 'novo.pdf']);
  });
});

it('dashboard traz os cinco próximos, sem os que já acabaram hoje', () => {
  criar({
    titulo: 'Cedo',
    inicio: '2027-03-10',
    fim: '2027-03-10',
    horaInicio: '08:00',
    horaFim: '09:00',
  });
  criar({
    titulo: 'Agora',
    inicio: '2027-03-10',
    fim: '2027-03-10',
    horaInicio: '14:00',
    horaFim: '15:00',
  });
  const eventos = titulos(chamar<Painel>('GET', 'painel').eventos);
  expect(eventos).toHaveLength(5);
  expect(eventos[0]).toBe('Agora');
});

it('intervalos das visões', () => {
  expect(intervalo('mes', '2027-03-10')).toEqual({ de: '2027-03-01', ate: '2027-04-04' });
  expect(intervalo('mes', '2027-02-10')).toEqual({ de: '2027-02-01', ate: '2027-02-28' });
  expect(intervalo('semana', '2027-03-14')).toEqual({ de: '2027-03-08', ate: '2027-03-14' });
  expect(intervalo('lista', '2027-12-31')).toEqual({ de: '2027-12-01', ate: '2027-12-31' });
  expect(somarMeses('2027-01-31', 1)).toBe('2027-02-01');
  expect(somarMeses('2027-01-31', -1)).toBe('2026-12-01');
  const dias = porDia([{ ...criar({ fim: '2027-03-17' }) }], '2027-03-14', '2027-03-18', '2027-03');
  expect(dias.map((d) => d.eventos.length)).toEqual([0, 1, 1, 1, 0]);
});
