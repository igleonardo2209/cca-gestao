import { Livro, lacunas, LivroEnviado, sequencias } from '../app/features/materiais/modelos';
import { menuPermitido } from '../app/core/sessao.service';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos, permissoesDe } from './dados';
import { Cargo } from '../app/core/modelos';

const falha = (acao: () => unknown): string => {
  try {
    acao();
  } catch (e) {
    return (e as { codigo: string }).codigo;
  }
  return 'aceitou';
};

describe('API simulada', () => {
  let b: Banco;
  const entrar = (conta: string, senha = 'demo-cca-2027') =>
    responder(b, 'POST', '/api/sessao', { email: `${conta}@demo.example`, senha });
  const envio = (
    l: Partial<LivroEnviado> = {},
    criterios: [string, number, (number | null)?][] = [['Prova', 100]],
  ): LivroEnviado => ({
    nome: 'Livro teste',
    colecao: 'Teste',
    idioma: 'Inglês',
    nivel: 'A1',
    publico: 'GERAL',
    editora: '',
    paginas: null,
    descricao: '',
    proximoId: null,
    disponivel: true,
    ativar: false,
    avaliacao: {
      unidades: 10,
      unidadesPorProva: 2,
      mediaMinima: 60,
      criterios: criterios.map(([nome, pontos, minimo = null]) => ({ nome, pontos, minimo })),
    },
    ...l,
  });
  const criar = (l: LivroEnviado) => responder(b, 'POST', '/api/livros', l) as Livro;
  const gravar = (id: number, l: LivroEnviado) =>
    responder(b, 'PUT', `/api/livros/${id}`, l) as Livro;
  const comoEnvio = ({ id: _id, ativo, rascunho, ...d }: Livro): LivroEnviado => ({
    ...d,
    avaliacao: structuredClone((rascunho ?? ativo)!),
    ativar: false,
  });
  beforeEach(() => (b = bancoDeExemplos()));

  it('bloqueia a conta no quinto erro, mesmo com a senha certa depois', () => {
    for (let i = 1; i <= 4; i++) expect(falha(() => entrar('direcao', 'x'))).toBe('credenciais');
    expect(falha(() => entrar('direcao', 'x'))).toBe('conta_bloqueada');
    expect(falha(() => entrar('direcao'))).toBe('conta_bloqueada');
  });

  it('zera a contagem de erros ao entrar', () => {
    for (let i = 0; i < 4; i++) falha(() => entrar('direcao', 'x'));
    entrar('direcao');
    expect(falha(() => entrar('direcao', 'x'))).toBe('credenciais');
  });

  it('recusa chamadas sem sessão', () => {
    expect(falha(() => responder(b, 'GET', '/api/livros', null))).toBe('sessao_expirada');
  });

  it('professor consulta livros, mas não altera', () => {
    entrar('professor');
    expect(responder(b, 'GET', '/api/livros', null)).toHaveLength(20);
    expect(falha(() => criar(envio()))).toBe('sem_permissao');
    expect(falha(() => responder(b, 'DELETE', '/api/livros/7/rascunho', null))).toBe(
      'sem_permissao',
    );
  });

  it('Interchange tem 8 lacunas de 2 unidades e Passages tem 12 de uma', () => {
    const colunas = (nome: string) => {
      const a = b.livros.find((l) => l.nome === nome)!.ativo!;
      return lacunas(a.unidades, a.unidadesPorProva);
    };
    for (const n of ['Intro', '1', '2', '3'])
      expect(colunas(`Interchange ${n}`)).toEqual([
        '1-2',
        '3-4',
        '5-6',
        '7-8',
        '9-10',
        '11-12',
        '13-14',
        '15-16',
      ]);
    for (const n of ['1', '2'])
      expect(colunas(`Passages ${n}`)).toEqual(Array.from({ length: 12 }, (_, i) => `${i + 1}`));
  });

  it('lacunas com sobra ou valores inválidos', () => {
    expect(lacunas(7, 3)).toEqual(['1-3', '4-6', '7']);
    for (const [u, p] of [
      [null, 1],
      [5, null],
      [0, 1],
      [5, 0],
      [5, 6],
      [2.5, 1],
      [61, 1],
    ])
      expect(lacunas(u, p)).toEqual([]);
  });

  it('critérios e mínimos informados pela escola', () => {
    const c = (id: number) => b.livros[id - 1].ativo!.criterios.map((x) => [x.pontos, x.minimo]);
    expect(c(1)).toEqual([
      [25, 16],
      [25, null],
      [20, null],
      [15, null],
      [15, null],
    ]);
    expect(c(5)).toEqual([
      [50, 20],
      [25, null],
      [10, null],
      [10, null],
      [5, null],
    ]);
  });

  it('sequência padrão da escola vem primeiro, separada das outras', () => {
    expect(
      sequencias(b.livros)
        .map((s) => s.map((l) => l.nome))
        .slice(0, 1),
    ).toEqual([
      [
        'Interchange Intro',
        'Interchange 1',
        'Interchange 2',
        'Interchange 3',
        'Passages 1',
        'Passages 2',
      ],
    ]);
  });

  it('recusa sequência circular, próximo de outro idioma e nome repetido', () => {
    entrar('direcao');
    expect(falha(() => gravar(6, { ...comoEnvio(b.livros[5]), proximoId: 1 }))).toBe(
      'sequencia_circular',
    );
    expect(falha(() => gravar(6, { ...comoEnvio(b.livros[5]), proximoId: 6 }))).toBe(
      'sequencia_circular',
    );
    expect(falha(() => gravar(6, { ...comoEnvio(b.livros[5]), proximoId: 9 }))).toBe(
      'dados_invalidos',
    );
    expect(falha(() => criar(envio({ nome: ' passages 1 ' })))).toBe('nome_repetido');
  });

  it('só ativa com unidades e total 100, mas guarda rascunho incompleto', () => {
    entrar('secretaria');
    const parcial = envio({}, [['A', 99.5]]);
    expect(falha(() => criar({ ...parcial, ativar: true }))).toBe('total_diferente_100');
    expect(
      falha(() =>
        criar(
          envio({
            ativar: true,
            avaliacao: { ...envio().avaliacao, unidades: null, unidadesPorProva: null },
          }),
        ),
      ),
    ).toBe('sem_unidades');
    expect(criar(parcial)).toMatchObject({ id: 21, ativo: null, rascunho: { unidades: 10 } });
    expect(
      gravar(
        21,
        envio({ ativar: true }, [
          ['A', 33.3],
          ['B', 33.3],
          ['C', 33.4],
        ]),
      ),
    ).toMatchObject({ ativo: { versao: 1 }, rascunho: null });
  });

  it('mudar só os dados do livro não mexe na avaliação; mudar a avaliação vira rascunho até ativar', () => {
    entrar('coordenacao');
    const l = comoEnvio(b.livros[0]);
    expect(gravar(1, { ...l, editora: 'X' })).toMatchObject({
      editora: 'X',
      ativo: { versao: 1 },
      rascunho: null,
    });
    l.avaliacao.criterios[0].minimo = 15;
    const editado = gravar(1, l);
    expect(editado).toMatchObject({ ativo: { versao: 1 }, rascunho: { versao: 2 } });
    expect(editado.ativo!.criterios[0].minimo).toBe(16);
    expect(gravar(1, { ...l, ativar: true })).toMatchObject({
      ativo: { versao: 2 },
      rascunho: null,
    });
    expect(gravar(1, { ...l, ativar: true })).toMatchObject({ ativo: { versao: 2 } });
  });

  it('recusa mínimo acima dos pontos, critério repetido, valor negativo e nível inexistente', () => {
    entrar('direcao');
    for (const c of [
      [['P', 25, 26]],
      [
        ['P', 25],
        ['p ', 25],
      ],
      [['P', -5]],
    ] as [string, number, number?][][])
      expect(falha(() => criar(envio({}, c)))).toBe('dados_invalidos');
    expect(falha(() => criar(envio({ nivel: 'Z9' })))).toBe('dados_invalidos');
  });

  it('monta o menu conforme o cargo', () => {
    const ids = (cargo: Cargo) =>
      menuPermitido(permissoesDe(b, { cargo })).flatMap((g) => g.itens.map((i) => i.id));
    expect(ids('DIRECAO')).toHaveLength(25);
    expect(ids('PROFESSOR')).not.toEqual(expect.arrayContaining(['usuarios']));
    for (const c of ['COORDENACAO', 'SECRETARIA', 'PROFESSOR'] as const)
      for (const restrito of ['usuarios', 'seguranca', 'configuracoes'])
        expect(ids(c)).not.toContain(restrito);
    expect(menuPermitido({})).toEqual([]);
  });
});
