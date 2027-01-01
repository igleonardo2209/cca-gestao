import { Sessao } from '../app/core/modelos';
import { Configuracao, PaginaConfiguracao, Secao } from '../app/features/configuracoes/modelos';
import { Central } from '../app/features/notificacoes/modelos';
import {
  ComSenha,
  PermissoesCargo,
  PessoaSemAcesso,
  Usuario,
  UsuarioResumo,
} from '../app/features/usuarios/modelos';
import { cnpjValido, mascarar } from '../app/shared/formatos';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos } from './dados';

let b: Banco;
const chamar = <T = Usuario>(metodo: string, url: string, corpo: unknown = null) =>
  responder(b, metodo, `/api/${url}`, corpo) as T;
const SENHA = 'demo-cca-2027';
const entrar = (conta: string, senha = SENHA) =>
  chamar<Sessao>('POST', 'sessao', {
    email: conta.includes('@') ? conta : `${conta}@demo.example`,
    senha,
  });
const falha = (acao: () => unknown): string => {
  try {
    acao();
  } catch (e) {
    return (e as { codigo?: string }).codigo ?? String(e);
  }
  return 'aceitou';
};
const DIRECAO = 4;
const SECRETARIA = 6;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-03-10T14:10:00'));
  b = bancoDeExemplos();
  entrar('direcao');
});
afterEach(() => vi.useRealTimers());

describe('usuários', () => {
  const novo = () => {
    const p = chamar<PessoaSemAcesso[]>('GET', 'usuarios/disponiveis').find(
      (x) => x.cargo === 'PROFESSOR',
    )!;
    return chamar<ComSenha>('POST', 'usuarios', {
      colaboradorId: p.id,
      email: ' Nova@Demo.example ',
      senha: SENHA,
      usuario: '',
      cargo: 'PROFESSOR',
    });
  };

  it('só a direção entra no módulo', () => {
    for (const conta of ['coordenacao', 'secretaria', 'professor']) {
      entrar(conta);
      for (const url of ['usuarios', 'usuarios/4', 'permissoes/PROFESSOR', 'configuracoes'])
        expect(falha(() => chamar('GET', url))).toBe('sem_permissao');
      expect(falha(() => chamar('POST', 'usuarios/4/senha'))).toBe('sem_permissao');
    }
  });

  it('nunca devolve a senha de ninguém nas consultas', () => {
    novo();
    const tudo = JSON.stringify([chamar('GET', 'usuarios'), chamar('GET', 'usuarios/1')]);
    expect(tudo).not.toContain(SENHA);
    expect(tudo).not.toMatch(/senha"/i);
    // A tela de login da demonstração lista só as contas de exemplo.
    expect(chamar<unknown[]>('GET', 'demo/contas')).toHaveLength(5);
  });

  it('cria o acesso com senha provisória, que precisa ser trocada antes de tudo', () => {
    const { usuario, senha } = novo();
    expect(usuario).toMatchObject({ email: 'nova@demo.example', provisoria: true });
    expect(senha).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);

    expect(entrar('nova@demo.example', senha).trocarSenha).toBe('PROVISORIA');
    expect(falha(() => chamar('GET', 'painel'))).toBe('trocar_senha');
    expect(falha(() => chamar('PUT', 'conta/senha', { atual: senha, nova: senha }))).toBe(
      'senha_repetida',
    );
    chamar('PUT', 'conta/senha', { atual: senha, nova: 'uma senha bem longa' });
    expect(chamar<Sessao>('GET', 'sessao').trocarSenha).toBeNull();
    expect(falha(() => entrar('nova@demo.example', senha))).toBe('credenciais');
  });

  it('confere pessoa, e-mail e cargo ao criar', () => {
    const criar = (d: object) =>
      falha(() =>
        chamar('POST', 'usuarios', {
          colaboradorId: 2,
          senha: SENHA,
          email: 'x@demo.example',
          usuario: '',
          cargo: 'PROFESSOR',
          ...d,
        }),
      );
    expect(criar({ colaboradorId: 1 })).toBe('dados_invalidos');
    expect(criar({ email: 'sem-arroba' })).toBe('dados_invalidos');
    expect(criar({ cargo: 'OUTRO' })).toBe('dados_invalidos');
    expect(criar({ email: 'DIRECAO@demo.example' })).toBe('email_em_uso');
    expect(
      falha(() =>
        chamar('PUT', `usuarios/${SECRETARIA}`, {
          email: 'secretaria@demo.example',
          usuario: '',
          cargo: 'PROFESSOR',
          senha: SENHA,
        }),
      ),
    ).toBe('cargo_exige_professor');
  });

  it('desbloqueia a conta e dá baixa no aviso', () => {
    for (let i = 0; i < 5; i++) falha(() => entrar('professor', 'errada'));
    entrar('direcao');
    const aviso = () =>
      chamar<Central>('GET', 'notificacoes').itens.find((n) => n.texto === 'CONTA_BLOQUEADA')!;
    expect(aviso()).toMatchObject({ lida: false, rota: '/usuarios/1' });
    expect(chamar('GET', 'usuarios/1').situacao).toBe('BLOQUEADO');
    expect(chamar('POST', 'usuarios/1/desbloqueio').situacao).toBe('ATIVO');
    expect(aviso().lida).toBe(true);
    expect(falha(() => chamar('POST', 'usuarios/1/desbloqueio'))).toBe('conta_nao_bloqueada');
    expect(falha(() => entrar('professor'))).toBe('aceitou');
  });

  it('o bloqueio termina sozinho em 15 minutos, e a conta recomeça do zero', () => {
    for (let i = 0; i < 5; i++) falha(() => entrar('professor', 'errada'));
    vi.setSystemTime(new Date('2027-03-10T14:24:59'));
    expect(falha(() => entrar('professor'))).toBe('conta_bloqueada');
    vi.setSystemTime(new Date('2027-03-10T14:25:00'));
    expect(falha(() => entrar('professor', 'errada'))).toBe('credenciais');
    expect(falha(() => entrar('professor'))).toBe('aceitou');
    entrar('direcao');
    expect(chamar('GET', 'usuarios/1').situacao).toBe('ATIVO');
  });

  it('mexer no acesso de alguém pede a senha de quem está mexendo', () => {
    const livre = chamar<PessoaSemAcesso[]>('GET', 'usuarios/disponiveis')[0].id;
    const nova = { colaboradorId: livre, email: 'x@demo.example', usuario: '', cargo: 'PROFESSOR' };
    const cargo = { email: 'coordenacao@demo.example', usuario: '', cargo: 'SECRETARIA' };
    const pedidos: [string, string, object][] = [
      ['POST', 'usuarios', nova],
      ['POST', 'usuarios/tv', { nome: 'TV', usuario: 'outra-tv' }],
      ['POST', 'usuarios/5/senha', {}],
      ['POST', 'usuarios/5/dois-fatores/desligar', {}],
    ];
    const antes = JSON.stringify(b.usuarios.map((x) => [x.senha, x.cargo, x.doisFatores]));
    for (const [metodo, url, corpo] of pedidos)
      expect(
        falha(() => chamar(metodo, url, { ...corpo, senha: 'x' })),
        url,
      ).toBe('senha_atual_incorreta');
    expect(falha(() => chamar('PUT', 'usuarios/5', cargo))).toBe('confirme_senha');
    expect(falha(() => chamar('PUT', 'usuarios/5', { ...cargo, senha: 'x' }))).toBe(
      'conta_bloqueada',
    );
    expect(JSON.stringify(b.usuarios.map((x) => [x.senha, x.cargo, x.doisFatores]))).toBe(antes);
  });

  it('desativar corta a entrada, sem revelar a situação a quem erra a senha', () => {
    chamar('PUT', 'usuarios/1/situacao', { ativo: false });
    expect(falha(() => entrar('professor', 'errada'))).toBe('credenciais');
    expect(falha(() => entrar('professor'))).toBe('conta_desativada');
    b.sessoes.push({ id: 99, colaboradorId: 1, aparelho: '', inicio: '', ultimo: '' });
    Object.assign(b, { sessao: 'professor@demo.example', sessaoId: 99 });
    expect(falha(() => chamar('GET', 'painel'))).toBe('sessao_expirada');
  });

  it('desligar a pessoa da equipe também corta o acesso', () => {
    const f = chamar<Record<string, unknown>>('GET', `funcionarios/${SECRETARIA}`);
    chamar('PUT', `funcionarios/${SECRETARIA}`, { ...f, ativo: false });
    expect(chamar('GET', `usuarios/${SECRETARIA}`).situacao).toBe('DESATIVADO');
    expect(falha(() => chamar('PUT', `usuarios/${SECRETARIA}/situacao`, { ativo: true }))).toBe(
      'pessoa_desligada',
    );
  });

  it('ninguém mexe no próprio acesso, e sempre resta uma direção', () => {
    const eu = { email: 'direcao@demo.example', usuario: '' };
    expect(falha(() => chamar('PUT', `usuarios/${DIRECAO}`, { ...eu, cargo: 'SECRETARIA' }))).toBe(
      'proprio_acesso',
    );
    expect(falha(() => chamar('PUT', `usuarios/${DIRECAO}/situacao`, { ativo: false }))).toBe(
      'proprio_acesso',
    );
    const f = chamar<Record<string, unknown>>('GET', `funcionarios/${DIRECAO}`);
    expect(falha(() => chamar('PUT', `funcionarios/${DIRECAO}`, { ...f, ativo: false }))).toBe(
      'proprio_acesso',
    );
    entrar('secretaria');
    expect(falha(() => chamar('PUT', `funcionarios/${DIRECAO}`, { ...f, ativo: false }))).toBe(
      'ultima_direcao',
    );
    // Com uma segunda direção, a primeira pode sair.
    entrar('direcao');
    chamar('PUT', 'usuarios/5', {
      email: 'coordenacao@demo.example',
      usuario: '',
      cargo: 'DIRECAO',
      senha: SENHA,
    });
    entrar('coordenacao');
    expect(chamar('PUT', `usuarios/${DIRECAO}/situacao`, { ativo: false }).situacao).toBe(
      'DESATIVADO',
    );
  });

  it('trocar o próprio e-mail mantém a sessão', () => {
    chamar('PUT', `usuarios/${DIRECAO}`, {
      email: 'nova@demo.example',
      usuario: '',
      cargo: 'DIRECAO',
    });
    expect(chamar<Sessao>('GET', 'sessao').email).toBe('nova@demo.example');
    expect(chamar('GET', `usuarios/${DIRECAO}`).movimentos.at(-1)!.tipo).toBe('ACESSO_EMAIL');
  });
});

describe('nome de usuário', () => {
  const mudar = (email: string, usuario: string, id = SECRETARIA) =>
    chamar('PUT', `usuarios/${id}`, { email, usuario, cargo: 'SECRETARIA' });
  const login = (email: string) => () =>
    chamar<Sessao>('POST', 'sessao', { email, senha: 'demo-cca-2027' });

  it('entra com ele ou com o e-mail; sem e-mail, só com ele', () => {
    expect(mudar('secretaria@demo.example', ' Livia.Rocha ').usuario).toBe('livia.rocha');
    for (const conta of ['LIVIA.ROCHA ', 'secretaria@demo.example'])
      expect(falha(login(conta)), conta).toBe('aceitou');
    entrar('direcao');
    const u = mudar('', 'livia.rocha');
    expect(u.movimentos.map((m) => m.tipo)).toEqual(['ACESSO_USUARIO', 'ACESSO_EMAIL']);
    expect(u.movimentos[1].dados).toMatchObject({ para: '–' });
    expect(falha(login('secretaria@demo.example'))).toBe('credenciais');
    expect(falha(login(''))).toBe('credenciais');
    expect(login('livia.rocha')().usuario).toBe('livia.rocha');
    // A sessão de quem não tem e-mail é a da própria pessoa.
    expect(chamar<Sessao>('GET', 'sessao').colaboradorId).toBe(SECRETARIA);
  });

  it('não se repete, não aceita formato estranho e um dos dois é obrigatório', () => {
    expect(falha(() => mudar('', 'ccapainelrecep'))).toBe('usuario_em_uso');
    for (const ruim of ['', 'abc', 'com espaço', 'joão.silva', 'a@b.co'])
      expect(
        falha(() => mudar('', ruim)),
        ruim,
      ).toBe('dados_invalidos');
  });
});

describe('administrador', () => {
  beforeEach(() => {
    chamar('PUT', 'usuarios/5', {
      email: '',
      usuario: 'adm.cca',
      cargo: 'ADMINISTRADOR',
      senha: SENHA,
    });
    chamar('DELETE', 'sessao');
    chamar('POST', 'sessao', { email: 'adm.cca', senha: 'demo-cca-2027' });
  });

  it('tem as permissões da direção e, só ele, as falhas do sistema', () => {
    const dele = chamar<Sessao>('GET', 'sessao').permissoes;
    entrar('direcao');
    const direcao = chamar<Sessao>('GET', 'sessao').permissoes;
    expect(dele).toEqual({ ...direcao, 'falhas:ver': 'TODOS' });
    expect(direcao).not.toHaveProperty('falhas:ver');
  });

  it('pode mudar o acesso da direção, mas o último com acesso total não sai', () => {
    const d = { email: 'direcao@demo.example', usuario: '', cargo: 'SECRETARIA', senha: SENHA };
    expect(chamar('PUT', `usuarios/${DIRECAO}`, d).cargo).toBe('SECRETARIA');
    entrar('direcao');
    const f = chamar<Record<string, unknown>>('GET', 'funcionarios/5');
    expect(falha(() => chamar('PUT', 'funcionarios/5', { ...f, ativo: false }))).toBe(
      'ultima_direcao',
    );
  });

  it('só outro administrador mexe na conta dele ou nomeia mais um', () => {
    entrar('direcao');
    const dele = { email: '', usuario: 'meu.adm', cargo: 'ADMINISTRADOR' };
    const outro = { email: 'secretaria@demo.example', usuario: '', cargo: 'ADMINISTRADOR' };
    for (const [metodo, url, corpo] of [
      ['PUT', 'usuarios/5', dele],
      ['POST', 'usuarios/5/senha', { senha: SENHA }],
      ['POST', 'usuarios/5/dois-fatores/desligar', { senha: SENHA }],
      ['PUT', `usuarios/${SECRETARIA}`, { ...outro, senha: SENHA }],
    ] as const)
      expect(
        falha(() => chamar(metodo, url, corpo)),
        url,
      ).toBe('so_administrador');
    // Sem nenhum em uso, a direção escolhe o primeiro.
    chamar('PUT', 'usuarios/5/situacao', { ativo: false });
    expect(chamar('PUT', `usuarios/${SECRETARIA}`, { ...outro, senha: SENHA }).cargo).toBe(
      'ADMINISTRADOR',
    );
  });

  it('altera a observação e cancela a solicitação de outra pessoa; a direção não', () => {
    entrar('professor');
    const lista = chamar<{ lista: { id: number }[] }>('POST', 'alunos/1/anotacoes', {
      texto: 'Do professor',
    }).lista;
    const nota = `alunos/1/anotacoes/${lista[0].id}`;
    const pedido = chamar<{ id: number }>('POST', 'solicitacoes', {
      ...{ tipo: 'OUTRO', setor: 'SECRETARIA', livroId: null, prova: null, paginas: '' },
      ...{ copias: null, turmaId: null, assunto: 'Teste', detalhe: '', prazo: null },
      urgente: false,
    });
    const cancelar = () =>
      chamar<{ situacao: string }>('PUT', `solicitacoes/${pedido.id}/situacao`, {
        situacao: 'CANCELADA',
        texto: '',
      });
    entrar('direcao');
    expect(falha(() => chamar('PUT', nota, { texto: 'x' }))).toBe('sem_permissao');
    expect(falha(cancelar)).toBe('sem_permissao');
    chamar('DELETE', 'sessao');
    chamar('POST', 'sessao', { email: 'adm.cca', senha: 'demo-cca-2027' });
    expect(falha(() => chamar('PUT', nota, { texto: 'Corrigida' }))).toBe('aceitou');
    expect(cancelar().situacao).toBe('CANCELADA');
    // Quem pediu fica sabendo.
    entrar('professor');
    expect(
      chamar<Central>('GET', 'notificacoes').itens.some((n) => n.texto === 'SOLICITACAO_CANCELADA'),
    ).toBe(true);
  });
});

describe('permissões dos cargos', () => {
  const ler = (cargo = 'PROFESSOR') => chamar<PermissoesCargo>('GET', `permissoes/${cargo}`);
  const gravar = (permissoes: string[], alcance = 'TODOS', cargo = 'COORDENACAO') =>
    chamar<PermissoesCargo>('PUT', `permissoes/${cargo}`, { alcance, permissoes });

  it('a mudança vale para o cargo e fica no histórico', () => {
    const antes = ler('COORDENACAO').permissoes;
    const r = gravar([...antes.filter((p) => p !== 'materiais:editar'), 'comunicados:editar']);
    expect(r.historico).toHaveLength(1);
    expect(r.historico[0]).toMatchObject({
      por: 'Helena Prado',
      mudancas: [
        { campo: 'permissoes.materiais:editar', de: true, para: false },
        { campo: 'permissoes.comunicados:editar', de: false, para: true },
      ],
    });
    gravar(r.permissoes);
    expect(ler('COORDENACAO').historico).toHaveLength(1);

    entrar('coordenacao');
    const dados = {
      titulo: 'Da coordenação',
      conteudo: 'Texto',
      publicacao: '2027-03-10',
      prioridade: 'NORMAL',
      anexoIds: [],
    };
    expect(falha(() => chamar('POST', 'comunicados', dados))).toBe('aceitou');
    expect(falha(() => chamar('POST', 'livros', {}))).toBe('sem_permissao');
  });

  it('o alcance muda o que a pessoa enxerga', () => {
    entrar('professor');
    const proprias = chamar<unknown[]>('GET', 'turmas').length;
    entrar('direcao');
    gravar(ler().permissoes, 'TODOS', 'PROFESSOR');
    entrar('professor');
    expect(chamar<unknown[]>('GET', 'turmas').length).toBeGreaterThan(proprias);
  });

  it('recusa o que não pode ser delegado ou não faria efeito', () => {
    for (const p of ['usuarios:ver', 'configuracoes:ver', 'seguranca:ver'])
      expect(falha(() => gravar([p]))).toBe('permissao_exclusiva');
    expect(falha(() => gravar(['turmas:ver', 'excecoes:autorizar']))).toBe('permissao_exclusiva');
    expect(falha(() => gravar(['avaliacoes:ver', 'notas:reabrir'], 'TODOS', 'SECRETARIA'))).toBe(
      'permissao_exclusiva',
    );
    // Sem poder ver; sem alcançar todas as turmas; inexistente.
    expect(falha(() => gravar(['alunos:editar']))).toBe('dados_invalidos');
    expect(falha(() => gravar(['alunos:ver', 'alunos:editar'], 'PROPRIAS_TURMAS'))).toBe(
      'dados_invalidos',
    );
    expect(falha(() => gravar(['nada:ver']))).toBe('dados_invalidos');
    expect(falha(() => gravar([], 'TODOS', 'DIRECAO'))).toBe('nao_encontrado');
  });
});

describe('senhas', () => {
  const trocar = (atual: string, nova: string) =>
    falha(() => chamar('PUT', 'conta/senha', { atual, nova }));

  it('vence no prazo da escola e pode ser desligada', () => {
    vi.setSystemTime(new Date('2027-06-07T14:10:00'));
    expect(entrar('direcao').trocarSenha).toBeNull();
    vi.setSystemTime(new Date('2027-06-08T14:10:00'));
    expect(entrar('direcao').trocarSenha).toBe('VENCIDA');
    b.configuracao.seguranca.senhaValidade = 0;
    expect(entrar('direcao').trocarSenha).toBeNull();
  });

  it('recusa as últimas usadas, na quantidade definida', () => {
    expect(trocar(SENHA, 'segunda senha longa')).toBe('aceitou');
    expect(trocar('segunda senha longa', SENHA)).toBe('senha_usada');
    b.configuracao.seguranca.senhasLembradas = 0;
    expect(trocar('segunda senha longa', SENHA)).toBe('aceitou');
  });

  it('segue o tamanho mínimo configurado', () => {
    chamar('PUT', 'configuracoes/seguranca', {
      senhaMinimo: 16,
      senhaValidade: 0,
      senhasLembradas: 5,
      sessaoMinutos: 60,
      retencaoAnos: 5,
    });
    expect(chamar<Sessao>('GET', 'sessao').parametros.senhaMinimo).toBe(16);
    expect(trocar(SENHA, 'quinze letras!!')).toBe('dados_invalidos');
    expect(trocar(SENHA, 'dezesseis letras')).toBe('aceitou');
  });
});

describe('configurações', () => {
  const ler = () => chamar<PaginaConfiguracao>('GET', 'configuracoes');
  const gravar = <S extends Secao>(secao: S, mudanca: Partial<Configuracao[S]>) =>
    chamar<PaginaConfiguracao>('PUT', `configuracoes/${secao}`, { ...ler()[secao], ...mudanca });

  it('valida o CNPJ, inclusive com letras', () => {
    expect(cnpjValido('11222333000181')).toBe(true);
    expect(cnpjValido('12ABC34501DE35')).toBe(true);
    expect(cnpjValido('11222333000182')).toBe(false);
    expect(cnpjValido('00000000000000')).toBe(false);
    expect(mascarar('cnpj', '12abc34501de35')).toBe('12.ABC.345/01DE-35');
    expect(mascarar('cnpj', '112')).toBe('11.2');
  });

  it('os dados da escola saem no boletim conforme a escolha', () => {
    gravar('instituicao', { cnpj: '11.222.333/0001-81', telefone: '11900000000' });
    const boletim = () =>
      chamar<{ escola: { rodape: string; linhas: unknown[] } }>('GET', 'turmas/1/boletins/1')
        .escola;
    expect(boletim().linhas).toEqual([{ item: 'contato', valor: '(11) 90000-0000' }]);
    gravar('documentos', { boletins: ['cnpj'], rodape: ' Fim ' });
    expect(boletim()).toMatchObject({
      rodape: 'Fim',
      linhas: [{ item: 'cnpj', valor: '11.222.333/0001-81' }],
    });
    expect(ler().historico.documentos[0].mudancas).toHaveLength(3);
  });

  it('recusa dados e imagens inválidos', () => {
    expect(falha(() => gravar('instituicao', { nomeFantasia: ' ' }))).toBe('dados_invalidos');
    expect(falha(() => gravar('instituicao', { cnpj: '123' }))).toBe('dados_invalidos');
    for (const logo of [
      'https://exemplo.com/x.png',
      'data:image/svg+xml;base64,AAAA',
      `data:image/png;base64,${'A'.repeat(800_000)}`,
    ])
      expect(falha(() => gravar('instituicao', { logo }))).toBe('logo_invalida');
    expect(ler().historico.instituicao).toEqual([]);
  });

  it('os limites configurados mudam os alertas', () => {
    gravar('regras', { alertaFrequencia: 75, vagasPadrao: 12 });
    expect(b.parametros.alertaFrequencia).toBe(75);
    expect(chamar<Sessao>('GET', 'sessao').parametros.vagasPadrao).toBe(12);
    expect(ler().historico.regras[0].mudancas).toEqual([
      { campo: 'configuracoes.alertaFrequencia', de: 70, para: 75 },
      { campo: 'configuracoes.vagasPadrao', de: 0, para: 12 },
    ]);
    for (const n of [0, 101, 7.5, NaN])
      expect(falha(() => gravar('regras', { alertaFrequencia: n }))).toBe('dados_invalidos');
  });

  it('protege idiomas e níveis em uso', () => {
    const { idiomas } = ler();
    const enviar = (x: unknown) => falha(() => chamar('PUT', 'configuracoes/idiomas', x));
    const [ingles, espanhol] = idiomas;
    expect(enviar([ingles])).toBe('idioma_em_uso');
    expect(enviar([{ ...ingles, ativo: false }, espanhol])).toBe('idioma_em_uso');
    expect(enviar([{ ...ingles, niveis: ['A2'] }, espanhol])).toBe('nivel_em_uso');
    expect(enviar([...idiomas, { nome: 'ingles', niveis: ['A1'], ativo: true }])).toBe(
      'dados_invalidos',
    );
    expect(enviar([...idiomas, { nome: 'Francês', niveis: [], ativo: true }])).toBe(
      'dados_invalidos',
    );
    const frances = { nome: 'Francês', niveis: ['A1'], ativo: true };
    expect(enviar([...idiomas, frances])).toBe('aceitou');
    expect(chamar<unknown[]>('GET', 'idiomas')).toHaveLength(3);
    expect(enviar([...idiomas, { ...frances, ativo: false }])).toBe('aceitou');
    expect(chamar<unknown[]>('GET', 'idiomas')).toHaveLength(2);
  });
});

it('a lista de usuários traz a situação de cada um', () => {
  expect(chamar<UsuarioResumo[]>('GET', 'usuarios').map((x) => x.situacao)).toEqual(
    Array(5).fill('ATIVO'),
  );
});
