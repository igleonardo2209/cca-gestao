import {
  Comunicado,
  ComunicadoResumo,
  DadosComunicado,
  naFila,
  paraLer,
} from '../app/features/comunicados/modelos';
import { Central } from '../app/features/notificacoes/modelos';
import { Painel } from '../app/features/painel/modelos';
import { Anexo } from '../app/shared/anexos.service';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos } from './dados';

let b: Banco;
const chamar = <T = Comunicado>(metodo: string, url: string, corpo: unknown = null) =>
  responder(b, metodo, `/api/${url}`, corpo) as T;
const entrar = (conta: string, senha = 'demo-cca-2027') =>
  chamar('POST', 'sessao', { email: `${conta}@demo.example`, senha });
const falha = (acao: () => unknown): string => {
  try {
    acao();
  } catch (e) {
    return (e as { codigo?: string }).codigo ?? String(e);
  }
  return 'aceitou';
};
const dados = (x: Partial<DadosComunicado> = {}): DadosComunicado => ({
  titulo: 'Teste',
  conteudo: 'Texto',
  publicacao: '2027-03-10',
  prioridade: 'NORMAL',
  anexoIds: [],
  ...x,
});
const criar = (x: Partial<DadosComunicado> = {}) => chamar('POST', 'comunicados', dados(x));
const listar = () => chamar<ComunicadoResumo[]>('GET', 'comunicados');
const central = () => chamar<Central>('GET', 'notificacoes');
const textos = (tipo: string) =>
  central()
    .itens.filter((n) => n.tipo === tipo)
    .map((n) => n.texto);

// Quarta-feira, 14h10. A turma 1 é do Daniel e tem aula segunda e quarta.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-03-10T14:10:00'));
  b = bancoDeExemplos();
  entrar('secretaria');
});
afterEach(() => vi.useRealTimers());

describe('comunicados', () => {
  it('agendado só aparece para quem publica, até chegar o dia', () => {
    const c = criar({ publicacao: '2027-03-12' });
    expect(c.agendado).toBe(true);
    entrar('professor');
    expect(listar().some((x) => x.id === c.id)).toBe(false);
    expect(falha(() => chamar('GET', `comunicados/${c.id}`))).toBe('nao_encontrado');
    expect(central().itens.some((n) => n.rota === `/comunicados/${c.id}`)).toBe(false);
    vi.setSystemTime(new Date('2027-03-12T08:00:00'));
    expect(listar()[0].id).toBe(c.id);
    expect(central().itens.some((n) => n.rota === `/comunicados/${c.id}`)).toBe(true);
  });

  it('só direção e secretaria publicam, e só a direção vê quem leu', () => {
    const c = criar();
    expect(c.leituras).toBeNull();
    for (const conta of ['coordenacao', 'professor']) {
      entrar(conta);
      expect(falha(() => criar())).toBe('sem_permissao');
      expect(falha(() => chamar('PUT', `comunicados/${c.id}`, dados()))).toBe('sem_permissao');
      expect(falha(() => chamar('DELETE', `comunicados/${c.id}`))).toBe('sem_permissao');
      expect(chamar('GET', `comunicados/${c.id}`).leituras).toBeNull();
    }
    entrar('direcao');
    const { leituras } = chamar('GET', `comunicados/${c.id}`);
    // Quem escreveu não entra na lista.
    expect(leituras!.map((l) => l.cargo).sort()).toEqual(['COORDENACAO', 'DIRECAO', 'PROFESSOR']);
  });

  it('confirma a leitura uma vez, e de novo só se o texto mudar', () => {
    const c = criar();
    expect(falha(() => chamar('POST', `comunicados/${c.id}/leitura`))).toBe('conflito');
    entrar('professor');
    central();
    const { lidoEm } = chamar('POST', `comunicados/${c.id}/leitura`);
    expect(lidoEm).toBe(new Date().toISOString());
    expect(central().itens.find((n) => n.rota === `/comunicados/${c.id}`)!.lida).toBe(true);
    vi.setSystemTime(new Date('2027-03-10T15:00:00'));
    expect(chamar('POST', `comunicados/${c.id}/leitura`).lidoEm).toBe(lidoEm);

    entrar('direcao');
    chamar('PUT', `comunicados/${c.id}`, dados({ conteudo: 'Outro' }));
    const daniel = () =>
      chamar('GET', `comunicados/${c.id}`).leituras!.find((l) => l.cargo === 'PROFESSOR')!;
    expect(daniel()).toMatchObject({ em: lidoEm, versaoAnterior: true });
    entrar('professor');
    vi.setSystemTime(new Date('2027-03-10T16:00:00'));
    chamar('POST', `comunicados/${c.id}/leitura`);
    entrar('direcao');
    expect(daniel().versaoAnterior).toBe(false);
  });

  it('a lista traz o começo do texto, avisa se mudou e conta quem confirmou', () => {
    const c = criar({ conteudo: `Primeira linha.\n${'palavra '.repeat(40)}` });
    const resumo = () => listar().find((x) => x.id === c.id)!;
    expect(resumo().confirmacoes).toBeNull();
    entrar('professor');
    expect(resumo().trecho).toMatch(/^Primeira linha\. palavra .*palavra…$/);
    expect(resumo().trecho.length).toBeLessThanOrEqual(161);
    expect([paraLer(resumo()), resumo().confirmacoes]).toEqual([true, null]);
    chamar('POST', `comunicados/${c.id}/leitura`);
    expect(paraLer(resumo())).toBe(false);
    entrar('direcao');
    expect(resumo().confirmacoes).toEqual({ lidas: 1, total: 3 });
    vi.setSystemTime(new Date('2027-03-10T15:00:00'));
    chamar('PUT', `comunicados/${c.id}`, dados({ conteudo: 'Outro' }));
    expect(resumo().confirmacoes).toEqual({ lidas: 0, total: 3 });
    entrar('professor');
    expect([resumo().mudou, paraLer(resumo())]).toEqual([true, true]);
  });

  it('na fila de leitura, o urgente vem antes do mais novo', () => {
    const urgente = criar({ prioridade: 'URGENTE' });
    const novo = criar();
    entrar('professor');
    const ids = naFila(listar()).map((c) => c.id);
    expect(ids.indexOf(urgente.id)).toBeLessThan(ids.indexOf(novo.id));
  });

  it('recusa dados inválidos e não muda a data do que já saiu', () => {
    for (const x of [
      { titulo: ' ' },
      { conteudo: '' },
      { publicacao: '2027-03-09' },
      { publicacao: '2027-02-31' },
      { prioridade: 'X' as 'NORMAL' },
      { anexoIds: [99] },
    ])
      expect(
        falha(() => criar(x)),
        JSON.stringify(x),
      ).toBe('dados_invalidos');
    const c = criar();
    expect(
      falha(() => chamar('PUT', `comunicados/${c.id}`, dados({ publicacao: '2027-03-20' }))),
    ).toBe('dados_invalidos');
    const agendado = criar({ publicacao: '2027-03-20' });
    const mudado = chamar('PUT', `comunicados/${agendado.id}`, dados({ publicacao: '2027-03-22' }));
    expect(mudado).toMatchObject({ publicacao: '2027-03-22', edicao: null });
  });

  it('excluir tira das telas e dos avisos, mas o registro fica', () => {
    const c = criar();
    entrar('professor');
    expect(central().itens.some((n) => n.rota === `/comunicados/${c.id}`)).toBe(true);
    entrar('secretaria');
    chamar('DELETE', `comunicados/${c.id}`);
    entrar('professor');
    expect(central().itens.some((n) => n.rota === `/comunicados/${c.id}`)).toBe(false);
    expect(listar().some((x) => x.id === c.id)).toBe(false);
    expect(b.comunicados.find((x) => x.id === c.id)!.excluido!.por).toBe('Lívia Rocha');
  });

  it('o anexo segue a visibilidade do comunicado', () => {
    const { id } = chamar<Anexo>('POST', 'arquivos', {
      nome: 'a.pdf',
      tamanho: 3,
      conteudo: 'data:application/pdf;base64,JVBERi0xLjc=',
    });
    criar({ publicacao: '2027-03-12', anexoIds: [id] });
    entrar('professor');
    expect(falha(() => chamar('GET', `arquivos/${id}`))).toBe('nao_encontrado');
    vi.setSystemTime(new Date('2027-03-12T08:00:00'));
    expect(chamar('GET', `arquivos/${id}`)).toContain('data:');
  });

  it('o dashboard mostra os últimos já publicados', () => {
    criar({ publicacao: '2027-03-30', titulo: 'Futuro' });
    const { comunicados } = chamar<Painel>('GET', 'painel');
    expect(comunicados.length).toBe(3);
    expect(comunicados.some((c) => c.agendado)).toBe(false);
  });
});

describe('notificações', () => {
  it('não repete a cada consulta', () => {
    entrar('professor');
    const antes = central();
    expect(antes.naoLidas).toBeGreaterThan(0);
    expect(central()).toEqual(antes);
  });

  it('marca, desmarca e marca todas, sem alcançar as de outra pessoa', () => {
    entrar('professor');
    const { itens, naoLidas } = central();
    const { id } = itens[0];
    expect(chamar<Central>('PUT', `notificacoes/${id}`, { lida: true }).naoLidas).toBe(
      naoLidas - 1,
    );
    expect(chamar<Central>('PUT', `notificacoes/${id}`, { lida: false }).naoLidas).toBe(naoLidas);
    expect(chamar<Central>('POST', 'notificacoes/lidas').naoLidas).toBe(0);
    entrar('secretaria');
    expect(falha(() => chamar('PUT', `notificacoes/${id}`, { lida: true }))).toBe('nao_encontrado');
  });

  it('respeita o que a pessoa desligou, mas comunicado sempre avisa', () => {
    entrar('professor');
    chamar('PUT', 'notificacoes/preferencias', { desligados: ['ACADEMICO', 'PLANEJAMENTO'] });
    expect(textos('ACADEMICO')).toEqual([]);
    expect(textos('PLANEJAMENTO')).toEqual([]);
    expect(textos('COMUNICADO').length).toBeGreaterThan(0);
    expect(
      falha(() => chamar('PUT', 'notificacoes/preferencias', { desligados: ['COMUNICADO'] })),
    ).toBe('dados_invalidos');
    chamar('PUT', 'notificacoes/preferencias', { desligados: [] });
    expect(textos('ACADEMICO').length).toBeGreaterThan(0);
  });

  it('avisa de evento na véspera, e de novo se ele mudar de dia', () => {
    const evento = {
      tipo: 'OUTRO',
      titulo: 'Festa',
      descricao: '',
      inicio: '2027-03-13',
      fim: '2027-03-13',
      horaInicio: '',
      horaFim: '',
      turmaIds: [],
      anexoIds: [],
    };
    const { id } = chamar<{ id: number }>('POST', 'eventos', evento);
    const festas = () => central().itens.filter((n) => n.dados['titulo'] === 'Festa').length;
    expect(festas()).toBe(0);
    vi.setSystemTime(new Date('2027-03-12T09:00:00'));
    expect(festas()).toBe(1);
    chamar('PUT', `eventos/${id}`, { ...evento, inicio: '2027-03-20', fim: '2027-03-20' });
    vi.setSystemTime(new Date('2027-03-19T09:00:00'));
    expect(festas()).toBe(2);
    chamar('DELETE', `eventos/${id}`);
    expect(festas()).toBe(0);
  });

  it('alerta acadêmico vai para quem acompanha o aluno, não para a secretaria', () => {
    expect(textos('ACADEMICO')).toEqual([]);
    entrar('direcao');
    const todos = central().itens.filter((n) => n.tipo === 'ACADEMICO');
    entrar('professor');
    const meus = central().itens.filter((n) => n.tipo === 'ACADEMICO');
    expect(meus.length).toBeGreaterThan(0);
    const minhas = b.turmas.filter((t) => t.professorId === 1).map((t) => t.nome);
    expect(meus.every((n) => minhas.includes(n.dados['turma']))).toBe(true);
    expect(todos.length).toBeGreaterThanOrEqual(meus.length);
  });

  it('aula sem planejamento: dá baixa sozinha quando o professor planeja', () => {
    // Domingo: a turma 1 tem aula na segunda, e ainda não foi planejada.
    vi.setSystemTime(new Date('2027-03-14T10:00:00'));
    entrar('professor');
    const aviso = () => central().itens.find((n) => n.rota === '/planejamento/1/2027-03-15')!;
    expect(aviso().lida).toBe(false);
    chamar('PUT', 'turmas/1/planos/2027-03-15', {
      conteudo: 'Unidade 3',
      objetivos: '',
      atividades: '',
      materiais: '',
      material: '',
      observacoes: '',
      vistos: 0,
    });
    expect(aviso().lida).toBe(true);
    entrar('coordenacao');
    expect(textos('PLANEJAMENTO')).toEqual([]);
  });

  it('pedido de correção avisa quem aprova; a decisão avisa o professor', () => {
    entrar('professor');
    const aula = b.aulas.find((a) => a.turmaId === 1)!;
    const { alunoId, situacao } = aula.presencas[0];
    chamar('POST', `turmas/1/aulas/${aula.data}/correcoes`, {
      presencas: [
        {
          alunoId,
          situacao: situacao === 'PRESENTE' ? 'AUSENTE' : 'PRESENTE',
          justificativa: '',
        },
      ],
      motivo: 'Errei',
    });
    expect(textos('APROVACAO')).toEqual([]);
    entrar('coordenacao');
    const pedido = () => central().itens.find((n) => n.texto === 'CORRECAO_PEDIDA')!;
    expect(pedido().lida).toBe(false);
    entrar('direcao');
    chamar('POST', `correcoes/${b.correcoes.at(-1)!.id}`, { aprovar: true });
    entrar('coordenacao');
    expect(pedido().lida).toBe(true);
    entrar('professor');
    expect(textos('REGISTRO')).toContain('CORRECAO_APROVADA');
  });

  it('substituição avisa o titular, e o cancelamento também', () => {
    entrar('direcao');
    const substituto = b.equipe.find(
      (c) =>
        c.tipo === 'professores' && c.id !== 1 && c.ativo && c.idiomas.includes(b.turmas[0].idioma),
    )!;
    chamar('POST', 'turmas/1/substituicoes', {
      substitutoId: substituto.id,
      inicio: '2027-03-15',
      fim: '2027-03-17',
      motivo: 'Curso',
      autorizar: true,
    });
    entrar('professor');
    expect(textos('SUBSTITUICAO')).toEqual(['SUBSTITUIDO']);
    entrar('direcao');
    chamar('DELETE', `turmas/1/substituicoes/${b.turmas[0].substituicoes.at(-1)!.id}`);
    entrar('professor');
    expect(textos('SUBSTITUICAO')).toEqual(['SUBSTITUICAO_CANCELADA', 'SUBSTITUIDO']);
  });

  it('conta bloqueada avisa a direção', () => {
    for (let i = 0; i < 5; i++) falha(() => entrar('professor', 'x'));
    entrar('direcao');
    expect(textos('REGISTRO')).toEqual(['CONTA_BLOQUEADA']);
  });
});
