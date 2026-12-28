import {
  AlunoParaDocumento,
  Conteudo,
  Documento,
  DocumentoResumo,
  OpcoesDocumento,
} from '../app/features/documentos/modelos';
import { responder } from './api-simulada';
import { Banco, bancoInicial } from './dados';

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
  b = bancoInicial();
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
      turma: 'Intro Tarde',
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
