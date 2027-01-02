import { Boletim } from '../app/features/avaliacoes/modelos';
import {
  AlunoParaDocumento,
  Conteudo,
  Documento,
  DocumentoResumo,
  OpcoesDocumento,
} from '../app/features/documentos/modelos';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos, migrar, VERSAO_BANCO } from './dados';

let b: Banco;
const chamar = <T = Documento>(metodo: string, url: string, corpo: unknown = null) =>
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
const emitir = (corpo: object) => chamar('POST', 'documentos', corpo);
const conteudo = <T extends Conteudo['tipo']>(d: Documento, _tipo: T) =>
  d.conteudo as Extract<Conteudo, { tipo: T }>;
const comLivro = () => b.resultados[0].alunoId;
const opcoes = (id: number) => chamar<OpcoesDocumento>('GET', `documentos/opcoes/${id}`);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-03-10T14:10:00'));
  b = bancoDeExemplos();
  entrar('secretaria');
});
afterEach(() => vi.useRealTimers());

describe('documentos', () => {
  it('professor não emite nem consulta', () => {
    entrar('professor');
    for (const url of ['documentos', 'documentos/alunos', 'documentos/opcoes/1', 'documentos/1'])
      expect(falha(() => chamar('GET', url))).toBe('sem_permissao');
    expect(falha(() => emitir({ alunoId: 1, tipo: 'MATRICULA' }))).toBe('sem_permissao');
  });

  it('a prévia não numera nem guarda nada', () => {
    const p = chamar('POST', 'documentos/previa', { alunoId: 1, tipo: 'MATRICULA' });
    expect(p).toMatchObject({ id: null, numero: null, data: '2027-03-10' });
    expect(b.documentos).toHaveLength(0);
  });

  it('numera em sequência e recomeça no ano seguinte', () => {
    const n = () => emitir({ alunoId: 1, tipo: 'HISTORICO' }).numero;
    expect([n(), n()]).toEqual(['0001/2027', '0002/2027']);
    b.configuracao.seguranca.senhaValidade = 0;
    vi.setSystemTime(new Date('2028-01-05T10:00:00'));
    expect(n()).toBe('0001/2028');
    const lista = chamar<DocumentoResumo[]>('GET', 'documentos');
    expect(lista.map((d) => d.id)).toEqual([3, 2, 1]);
    expect(b.alunos.find((a) => a.id === 1)!.movimentos.map((m) => m.tipo)).toContain(
      'DOCUMENTO_HISTORICO',
    );
  });

  it('matrícula atesta só quem está em turma ativa', () => {
    const d = emitir({ alunoId: 1, tipo: 'MATRICULA' });
    expect(conteudo(d, 'MATRICULA').turmas[0]).toMatchObject({
      idioma: 'Inglês',
      turma: 'Colômbia',
    });
    const fora = chamar<AlunoParaDocumento[]>('GET', 'documentos/alunos').find((a) => !a.ativo)!;
    expect(opcoes(fora.id).matricula).toBe(false);
    expect(falha(() => emitir({ alunoId: fora.id, tipo: 'MATRICULA' }))).toBe(
      'documento_sem_turma',
    );
  });

  it('frequência soma só o período, e falta justificada não conta', () => {
    const tudo = conteudo(
      emitir({ alunoId: 1, tipo: 'FREQUENCIA', de: '2027-01-01', ate: '2027-03-10' }),
      'FREQUENCIA',
    ).idiomas[0];
    // Este aluno também faz espanhol, que sai em outra linha.
    const ingles = b.turmas.filter((t) => t.idioma === 'Inglês').map((t) => t.id);
    const aulas = b.aulas.filter(
      (a) => ingles.includes(a.turmaId) && a.presencas.some((p) => p.alunoId === 1),
    );
    expect(tudo.presencas + tudo.faltas + tudo.justificadas).toBe(aulas.length);
    for (const [i, situacao] of (['PRESENTE', 'AUSENTE', 'JUSTIFICADO'] as const).entries())
      aulas[i].presencas.find((p) => p.alunoId === 1)!.situacao = situacao;
    aulas.slice(3).forEach((a) => (a.data = '2020-01-01'));
    const f = conteudo(
      emitir({ alunoId: 1, tipo: 'FREQUENCIA', de: '2027-01-01', ate: '2027-03-10' }),
      'FREQUENCIA',
    ).idiomas[0];
    expect(f).toMatchObject({ presencas: 1, faltas: 1, justificadas: 1, percentual: 50 });
  });

  it('recusa período invertido, futuro ou sem aulas', () => {
    const p = (de: string, ate: string) =>
      falha(() => emitir({ alunoId: 1, tipo: 'FREQUENCIA', de, ate }));
    expect(p('2027-03-10', '2027-01-01')).toBe('dados_invalidos');
    expect(p('2027-01-01', '2027-03-11')).toBe('dados_invalidos');
    expect(p('', '')).toBe('dados_invalidos');
    expect(p('2001-01-01', '2001-02-01')).toBe('documento_sem_aulas');
  });

  it('certificado só para livro com aprovação, e perde a validade se o resultado mudar', () => {
    const alunoId = comLivro();
    const [c] = opcoes(alunoId).concluidos;
    const d = emitir({ alunoId, tipo: 'CONCLUSAO', livro: c.chave });
    expect(d.conteudo).toMatchObject({ livro: c.livro, em: '2026-12-10' });
    expect(d.valido).toBe(true);
    expect(falha(() => emitir({ alunoId: 1, tipo: 'CONCLUSAO', livro: c.chave }))).toBe(
      'documento_sem_conclusao',
    );
    b.resultados.find((r) => r.alunoId === alunoId)!.resultado = 'REPROVADO';
    expect(chamar('GET', `documentos/${d.id}`).valido).toBe(false);
    expect(chamar<DocumentoResumo[]>('GET', 'documentos')[0].valido).toBe(false);
    expect(opcoes(alunoId).concluidos).toEqual([]);
  });

  it('o certificado sai preenchido, com o nível e as horas do contrato', () => {
    const r = b.resultados[0];
    const [c] = opcoes(r.alunoId).concluidos;
    const pedido = { alunoId: r.alunoId, tipo: 'CONCLUSAO', livro: c.chave };
    const previa = () => conteudo(chamar('POST', 'documentos/previa', pedido), 'CONCLUSAO');
    b.contratos = [];
    expect(previa()).toMatchObject({ nivel: 'A1', nivelNome: 'Beginner', horas: 100 });
    const outro = bancoDeExemplos().contratos[0];
    const contrato = (livro: string, ano: number, cargaHoraria: number) =>
      b.contratos.push({
        ...outro,
        ...{ alunoId: r.alunoId, idioma: r.idioma, livro, ano, situacao: 'EMITIDO' },
        condicoes: { ...outro.condicoes, cargaHoraria },
      });
    contrato('Outro livro', r.ano, 90);
    expect(previa().horas).toBe(90);
    contrato(r.livro, r.ano - 1, 80);
    expect(previa().horas).toBe(80);
    b.contratos.forEach((x) => (x.situacao = 'CANCELADO'));
    b.livros.find((l) => l.nome === r.livro)!.colecao = 'Nova';
    expect(previa().horas).toBeNull();
    expect(falha(() => emitir(pedido))).toBe('documento_sem_horas');
  });

  it('os livros infantis também têm nível, inclusive em quem já usava a demonstração', () => {
    const niveis = (x: Banco) =>
      x.livros
        .filter((l) => l.publico === 'INFANTIL')
        .map((l) => `${l.nome}: ${l.nivel}`)
        .sort();
    expect(niveis(b)).toEqual([
      'Global Changer I: A1',
      'Global Changer II: A2',
      'Global Changer Starter: Pre-A1',
      'Guess What I: Pre-A1',
      'Guess What II: A1',
      'Guess What III: A1',
      'Pippa and Pop I: Pre-A1',
      'Pippa and Pop II: Pre-A1',
      'Pippa and Pop III: Pre-A1',
    ]);
    const antes = bancoDeExemplos();
    antes.versao = 41;
    antes.idiomas[0].niveis.shift();
    for (const l of antes.livros) if (l.publico === 'INFANTIL') l.nivel = null;
    antes.livros.find((l) => l.nome === 'Guess What I')!.nivel = 'A2';
    antes.resultados[0] = { ...antes.resultados[0], livro: 'Guess What III', nivel: null };
    const depois = migrar(antes)!;
    expect(depois.idiomas[0].niveis[0]).toBe('Pre-A1');
    expect(niveis(depois)).toContain('Guess What I: A2');
    expect(niveis(depois)).toContain('Global Changer II: A2');
    expect(depois.resultados[0].nivel).toBe('A1');
  });

  it('a direção corrige o certificado; a secretaria não', () => {
    const { alunoId, livro } = b.resultados[0];
    const certificado = {
      ...{ aluno: ' Maria ', livro: 'Passages 1A', nivel: 'B2.1', nivelNome: '' },
      ...{ horas: 60, em: '2026-12-01' },
    };
    const pedido = {
      ...{ alunoId, tipo: 'CONCLUSAO', livro: opcoes(alunoId).concluidos[0].chave },
      certificado,
    };
    entrar('direcao');
    const d = emitir(pedido);
    expect(d.conteudo).toMatchObject({ aluno: 'Maria', livro: 'Passages 1A', nivelNome: null });
    expect(d.aluno.nome).not.toBe('Maria');
    expect(d.valido).toBe(true);
    expect(chamar<DocumentoResumo[]>('GET', 'documentos')[0].livro).toBe(livro);
    for (const ruim of [{ aluno: ' ' }, { horas: 0 }, { em: '2999-01-01' }])
      expect(falha(() => emitir({ ...pedido, certificado: { ...certificado, ...ruim } }))).toBe(
        'dados_invalidos',
      );
    entrar('secretaria');
    expect(falha(() => emitir(pedido))).toBe('sem_permissao');
  });

  it('histórico traz aprovações e reprovações, e o que está em andamento', () => {
    const alunoId = comLivro();
    b.resultados.push({
      ...b.resultados[0],
      ano: 2025,
      em: '2025-12-10T15:00:00Z',
      resultado: 'REPROVADO',
    });
    const h = conteudo(emitir({ alunoId, tipo: 'HISTORICO' }), 'HISTORICO');
    expect(h.livros.map((l) => l.resultado)).toEqual(['REPROVADO', 'APROVADO']);
    expect(h.emCurso.length).toBeGreaterThan(0);
  });

  it('histórico traz todos os boletins, do primeiro livro ao atual, com as notas de cada um', () => {
    const h = conteudo(emitir({ alunoId: 2, tipo: 'HISTORICO' }), 'HISTORICO');
    expect(h.boletins.map((x) => x.livro)).toEqual(['Interchange Intro', 'Interchange 1']);
    const [intro, atual] = h.boletins;
    expect(intro).toMatchObject({
      parcial: false,
      resultado: 'APROVADO',
      media: h.livros[0].media,
    });
    expect(intro.resultados.every((r) => r.completa)).toBe(true);
    expect(intro.frequencia.percentual).toBeCloseTo(h.livros[0].percentual!, 5);
    expect(atual).toMatchObject({ parcial: true, resultado: null });
    expect(h.livros[0].semBoletim).toBe(false);
    // O mesmo que a tela do boletim mostra, sem o que é só da tela.
    const tela = chamar<Boletim>('GET', `turmas/${intro.turmaId}/boletins/2`);
    expect(intro).toEqual({ ...tela, podeObservar: false, alteracoes: null });
  });

  it('histórico avisa o livro que é de antes do sistema', () => {
    const r = b.resultados.find((x) => x.turmaId === 0)!;
    const h = conteudo(emitir({ alunoId: r.alunoId, tipo: 'HISTORICO' }), 'HISTORICO');
    expect(h.livros.find((l) => l.livro === r.livro)!.semBoletim).toBe(true);
    expect(h.boletins.some((x) => x.livro === r.livro)).toBe(false);
  });

  it('quem trocou de turma no meio do livro tem um boletim só', () => {
    const [antiga, nova] = [3, 6].map((id) => b.turmas.find((t) => t.id === id)!);
    const v = antiga.vinculos.find((x) => x.alunoId === 9)!;
    for (const saida of ['TRANSFERENCIA', 'RETIRADA'] as const) {
      Object.assign(v, { fim: '2027-03-01', saida });
      nova.vinculos = [{ alunoId: 9, inicio: '2027-03-02', fim: null, saida: null, desde: 1 }];
      const { boletins } = conteudo(emitir({ alunoId: 9, tipo: 'HISTORICO' }), 'HISTORICO');
      expect(boletins.map((x) => x.turmaId)).toEqual(['6']);
      expect(boletins[0].media).not.toBeNull();
    }
  });

  it('quem saiu no meio do livro fica no ano em que saiu', () => {
    const t = b.turmas.find((x) => x.id === 3)!;
    t.cicloInicio = '2026-02-01';
    const v = t.vinculos.find((x) => x.alunoId === 9)!;
    Object.assign(v, { inicio: '2026-02-01', fim: '2026-08-10', saida: 'RETIRADA' });
    const { boletins } = conteudo(emitir({ alunoId: 9, tipo: 'HISTORICO' }), 'HISTORICO');
    expect(boletins.map((x) => [x.turmaId, x.ano])).toEqual([['3', 2026]]);
  });

  it('histórico emitido não muda com notas novas, e não guarda a logo', () => {
    b.configuracao.instituicao.logo = 'data:image/png;base64,AAAA';
    b.observacoes.push({
      id: 1,
      alunoId: 2,
      turmaId: 2,
      ciclo: 1,
      texto: 'Muito participativo.',
      por: 'Daniel Nunes',
      em: '2027-03-01T12:00:00.000Z',
    });
    const d = emitir({ alunoId: 2, tipo: 'HISTORICO' });
    const { boletins } = conteudo(d, 'HISTORICO');
    expect(boletins.at(-1)!.observacoes).toMatchObject([
      { texto: 'Muito participativo.', podeRemover: false },
    ]);
    expect(boletins.every((x) => x.escola.logo?.includes('AAAA'))).toBe(true);
    b.notas = [];
    b.observacoes = [];
    expect(chamar('GET', `documentos/${d.id}`)).toEqual(d);
    expect(JSON.stringify(b.documentos)).not.toContain('AAAA');
  });

  it('quem já usava a demonstração mantém o histórico emitido e ganha a turma concluída', () => {
    const d = emitir({ alunoId: 2, tipo: 'HISTORICO' });
    const antigo = structuredClone(b);
    antigo.versao = 25;
    antigo.turmas = antigo.turmas.filter((t) => t.nome !== 'Islândia');
    antigo.resultados.forEach((r) => (r.turmaId = 0));
    const c = conteudo(antigo.documentos[0] as unknown as Documento, 'HISTORICO');
    delete (c as Partial<typeof c>).boletins;
    b = migrar(antigo)!;
    expect(b.versao).toBe(VERSAO_BANCO);
    expect(b.turmas.at(-1)).toMatchObject({ nome: 'Islândia', situacao: 'ENCERRADA' });
    const depois = conteudo(chamar('GET', `documentos/${d.id}`), 'HISTORICO');
    expect(depois).toMatchObject({ boletins: [], livros: [{ livro: 'Interchange Intro' }] });
  });

  it('a segunda via sai igual, mesmo com o cadastro mudado', () => {
    b.configuracao.instituicao.logo = 'data:image/png;base64,AAAA';
    const d = emitir({ alunoId: 1, tipo: 'MATRICULA' });
    b.alunos.find((a) => a.id === 1)!.nome = 'Outro Nome';
    b.configuracao.instituicao.nomeFantasia = 'Outra escola';
    expect(chamar('GET', `documentos/${d.id}`)).toEqual(d);
    expect(d.escola.logo).toContain('AAAA');
    expect(JSON.stringify(b.documentos)).not.toContain('AAAA');
  });
});
