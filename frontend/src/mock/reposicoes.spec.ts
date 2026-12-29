import { Aluno } from '../app/features/alunos/modelos';
import { Aula, MinhasAulas, PainelFrequencia, Presenca } from '../app/features/frequencia/modelos';
import { PainelReposicoes } from '../app/features/reposicoes/modelos';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos, migrar, VERSAO_BANCO } from './dados';

let b: Banco;
const chamar = <T = PainelReposicoes>(metodo: string, url: string, corpo: unknown = null) =>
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
// Quarta-feira. A turma 1 tem aula seg e qua, 14:00–15:30, com o professor 1.
const HOJE = '2027-03-10';
const SEXTA = '2027-03-12';
const FALTA = { alunoId: 7, turmaId: 1, dataFalta: HOJE };
const dados = (x = {}) => ({
  professorId: 1,
  data: SEXTA,
  inicio: '16:00',
  fim: '17:00',
  ...x,
});
const marcar = (x = {}, falta = FALTA) => chamar('POST', 'reposicoes', { ...falta, ...dados(x) });
const confirmar = (veio: boolean, feito = '') =>
  chamar('PUT', `reposicoes/${b.reposicoes.at(-1)!.id}/resultado`, { veio, feito });
const agora = (data: string) => vi.setSystemTime(new Date(`${data}T18:00:00`));
const doAluno = () =>
  chamar<PainelFrequencia>('GET', 'frequencia').alunos.find((a) => a.id === 7 && a.turmaId === 1)!;
const chamada = (situacao: Presenca, data = HOJE) =>
  chamar<Aula>('POST', `turmas/1/aulas/${data}`, {
    presencas: [1, 7, 13, 19].map((alunoId) => ({
      alunoId,
      situacao: alunoId === 7 ? situacao : 'PRESENTE',
      justificativa: situacao === 'JUSTIFICADO' && alunoId === 7 ? 'Atestado' : '',
    })),
    conteudo: 'Unidade 3: rotina',
    atividades: '',
    observacao: '',
    tarefa: '',
    paginas: null,
    tarefaPaginas: null,
    tarefaUnidade: null,
  });

describe('reposição por aluno', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    agora(HOJE);
    b = bancoDeExemplos();
    b.configuracao.seguranca.senhaValidade = 0;
    b.reposicoes = [];
    entrar('professor');
    chamada('JUSTIFICADO');
  });
  afterEach(() => vi.useRealTimers());

  it('falta reposta vira presença na frequência, no ano, na turma e na aula; a chamada fica como foi', () => {
    const antes = doAluno();
    expect(marcar().marcadas[0]).toMatchObject({ aluno: expect.any(String), podeConfirmar: false });
    expect(doAluno()).toMatchObject({ presencas: antes.presencas, faltas: antes.faltas });
    agora(SEXTA);
    const p = confirmar(true, 'Diálogos da unidade 3');
    expect(p.passadas[0]).toMatchObject({ situacao: 'FEITA', feito: 'Diálogos da unidade 3' });
    expect(p.faltas.some((f) => f.alunoId === 7 && f.dataFalta === HOJE)).toBe(false);
    expect(doAluno()).toMatchObject({
      presencas: antes.presencas + 1,
      justificadas: antes.justificadas - 1,
      faltas: antes.faltas,
    });
    const { frequencia } = chamar<Aluno>('GET', 'alunos/7');
    expect(frequencia[0].presencas).toBe(antes.presencas + 1);
    const x = chamar<Aula>('GET', `turmas/1/aulas/${HOJE}`).alunos.find((a) => a.id === 7)!;
    expect(x).toMatchObject({ situacao: 'JUSTIFICADO', reposicao: { data: SEXTA, feita: true } });
  });

  it('falta sem justificativa não pode ser reposta; depois de justificada, pode', () => {
    b.aulas = b.aulas.filter((a) => a.data !== HOJE);
    chamada('AUSENTE');
    const minhas = () => chamar('GET', 'reposicoes?aluno=7').faltas.map((f) => f.dataFalta);
    expect(minhas()).not.toContain(HOJE);
    expect(falha(() => marcar())).toBe('reposicao_sem_falta');
    chamar('POST', `turmas/1/aulas/${HOJE}/justificativas`, { alunoId: 7, texto: 'Atestado' });
    expect(minhas()).toContain(HOJE);
    expect(falha(() => marcar())).toBe('aceitou');
  });

  it('não veio: a falta continua, pode ser marcada de novo e não é reposta duas vezes', () => {
    const antes = doAluno();
    marcar();
    agora(SEXTA);
    expect(confirmar(false, 'ignorado').passadas[0]).toMatchObject({
      situacao: 'FALTOU',
      feito: '',
    });
    expect(doAluno()).toMatchObject({
      presencas: antes.presencas,
      justificadas: antes.justificadas,
    });
    marcar({ data: '2027-03-19' });
    expect(falha(() => marcar())).toBe('reposicao_sem_falta');
    const primeira = b.reposicoes[0].id;
    expect(
      falha(() => chamar('PUT', `reposicoes/${primeira}/resultado`, { veio: true, feito: '' })),
    ).toBe('reposicao_repetida');
  });

  it('confirmação errada pode ser corrigida', () => {
    const antes = doAluno();
    marcar();
    agora(SEXTA);
    confirmar(true);
    confirmar(false);
    expect(doAluno()).toMatchObject({
      presencas: antes.presencas,
      justificadas: antes.justificadas,
    });
  });

  it('recusa conflito de professor e de aluno, ausência e dados errados', () => {
    entrar('secretaria');
    // Quarta, 14:00: a turma 1 está em aula, com o professor e o aluno.
    const quarta = { data: '2027-03-17', inicio: '15:00', fim: '16:00' };
    expect(falha(() => marcar(quarta))).toBe('reposicao_professor_ocupado');
    const outro = chamar('GET', 'reposicoes').professores.find(
      (p) => p.id !== 1 && p.idiomas.includes('Inglês'),
    )!;
    b.turmas.filter((t) => t.id !== 1).forEach((t) => (t.horarios = []));
    expect(falha(() => marcar({ ...quarta, professorId: outro.id }))).toBe(
      'reposicao_aluno_ocupado',
    );
    b.equipe
      .find((c) => c.id === 1)!
      .ausencias.push({
        id: 99,
        tipo: 'FALTA',
        inicio: SEXTA,
        fim: SEXTA,
        minutos: null,
        motivo: '',
        justificada: true,
      });
    expect(falha(() => marcar())).toBe('reposicao_professor_ausente');
    for (const x of [
      { data: '2027-03-09' },
      { data: '2027-02-31' },
      { data: '2029-01-01' },
      { fim: '16:00' },
      { inicio: '25:00' },
      { professorId: 4 },
      { professorId: 999 },
    ])
      expect(falha(() => marcar(x))).toBe('dados_invalidos');
    expect(b.reposicoes).toHaveLength(0);
  });

  it('vários alunos repõem juntos no mesmo horário; em horários cruzados, não', () => {
    marcar();
    const outra = b.aulas.find(
      (a) =>
        a.turmaId === 1 && a.presencas.some((p) => p.alunoId !== 7 && p.situacao === 'JUSTIFICADO'),
    )!;
    const { alunoId } = outra.presencas.find(
      (p) => p.alunoId !== 7 && p.situacao === 'JUSTIFICADO',
    )!;
    const falta = { alunoId, turmaId: 1, dataFalta: outra.data };
    expect(falha(() => marcar({ inicio: '16:30', fim: '17:30' }, falta))).toBe(
      'reposicao_professor_ocupado',
    );
    expect(marcar({}, falta).marcadas).toHaveLength(2);
  });

  it('professor marca só para si e nas turmas dele; quem dá a aula ou a gestão confirma', () => {
    expect(chamar('GET', 'reposicoes').professores.map((p) => p.id)).toEqual([1]);
    const alheia = b.aulas.find(
      (a) => a.turmaId === 4 && a.presencas.some((p) => p.situacao === 'JUSTIFICADO'),
    )!;
    const { alunoId } = alheia.presencas.find((p) => p.situacao === 'JUSTIFICADO')!;
    const falta = { alunoId, turmaId: 4, dataFalta: alheia.data };
    expect(falha(() => marcar({}, falta))).toBe('reposicao_sem_falta');
    // A secretaria põe o professor para repor a aula de uma turma que não é dele.
    entrar('secretaria');
    marcar({}, falta);
    const { id } = b.reposicoes[0];
    agora(SEXTA);
    expect(falha(() => confirmar(true))).toBe('sem_permissao');
    entrar('professor');
    expect(chamar<MinhasAulas>('GET', 'aulas/minhas').reposicoes).toMatchObject([{ id }]);
    expect(chamar('GET', 'reposicoes').marcadas[0]).toMatchObject({
      podeMudar: false,
      podeConfirmar: true,
    });
    expect(falha(() => chamar('DELETE', `reposicoes/${id}`))).toBe('sem_permissao');
    confirmar(true);
    entrar('coordenacao');
    expect(falha(() => confirmar(false))).toBe('aceitou');
  });

  it('avisa o professor quando outra pessoa marca, e tira o aviso ao cancelar', () => {
    entrar('secretaria');
    marcar();
    const avisos = () => b.notificacoes.filter((n) => n.texto === 'REPOSICAO');
    expect(avisos()).toMatchObject([{ colaboradorId: 1, dados: { data: SEXTA, hora: '16:00' } }]);
    chamar('PUT', `reposicoes/${b.reposicoes[0].id}`, dados({ inicio: '17:00', fim: '18:00' }));
    expect(avisos()).toMatchObject([{ dados: { hora: '17:00' } }]);
    expect(chamar('DELETE', `reposicoes/${b.reposicoes[0].id}`).marcadas).toEqual([]);
    expect(avisos()).toEqual([]);
  });

  it('só confirma a partir do dia, e a já confirmada não se remarca nem cancela', () => {
    marcar();
    expect(falha(() => confirmar(true))).toBe('reposicao_futura');
    agora(SEXTA);
    confirmar(true);
    const url = `reposicoes/${b.reposicoes[0].id}`;
    expect(falha(() => chamar('PUT', url, dados()))).toBe('reposicao_confirmada');
    expect(falha(() => chamar('DELETE', url))).toBe('reposicao_confirmada');
  });

  it('corrigir a chamada para presente ou excluir a aula pede antes corrigir a reposição feita', () => {
    marcar();
    agora(SEXTA);
    confirmar(true);
    entrar('coordenacao');
    const correcao = () =>
      chamar('POST', `turmas/1/aulas/${HOJE}/correcoes`, {
        presencas: [{ alunoId: 7, situacao: 'PRESENTE', justificativa: '' }],
        motivo: '',
      });
    expect(falha(correcao)).toBe('falta_reposta');
    expect(falha(() => chamar('DELETE', `turmas/1/aulas/${HOJE}`))).toBe('falta_reposta');
    expect(b.correcoes.some((c) => c.data === HOJE)).toBe(false);
    confirmar(false);
    correcao();
    expect(b.reposicoes).toEqual([]);
  });

  it('perder a justificativa por correção tira a reposição marcada', () => {
    marcar();
    entrar('coordenacao');
    chamar('POST', `turmas/1/aulas/${HOJE}/correcoes`, {
      presencas: [{ alunoId: 7, situacao: 'AUSENTE', justificativa: '' }],
      motivo: '',
    });
    expect(b.reposicoes).toEqual([]);
  });

  it('relatório de faltas mostra a reposta à parte', () => {
    marcar();
    agora(SEXTA);
    confirmar(true);
    entrar('secretaria');
    const r = chamar<{ linhas: Record<string, unknown>[] }>('POST', 'relatorios/faltas', {});
    expect(r.linhas.filter((l) => l['situacao'] === 'presenca.REPOSTA')).toHaveLength(1);
  });

  it('banco da versão publicada ganha as reposições sem perder nada', () => {
    const antigo = structuredClone(b) as Partial<Banco> & Banco;
    delete (antigo as Partial<Banco>).reposicoes;
    antigo.versao = 24;
    antigo.turmas[0].nome = 'Meu nome';
    for (const c of Object.values(antigo.cargos))
      c.permissoes = c.permissoes.filter((p) => p !== 'reposicoes:marcar');
    const novo = migrar(antigo)!;
    expect(novo.versao).toBe(VERSAO_BANCO);
    expect(novo.reposicoes).toEqual([]);
    expect(novo.turmas[0].nome).toBe('Meu nome');
    expect(novo.cargos.SECRETARIA.permissoes).toContain('reposicoes:marcar');
  });
});
