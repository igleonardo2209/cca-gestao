import { Aluno } from '../app/features/alunos/modelos';
import {
  Aula,
  AulasDaTurma,
  Correcao,
  MinhasAulas,
  PainelFrequencia,
  Presenca,
} from '../app/features/frequencia/modelos';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos } from './dados';
import { encerrar } from './turmas';

let b: Banco;
const chamar = <T = Aula>(metodo: string, url: string, corpo: unknown = null) =>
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
// Quarta-feira, no meio da aula da turma 1 (seg e qua, 14:00–15:30).
const HOJE = '2027-03-10';
const agora = (hora: string, data = HOJE) => vi.setSystemTime(new Date(`${data}T${hora}:00`));
const envio = (situacoes: Record<number, Presenca> = {}, x = {}) => ({
  presencas: [1, 7, 13, 19].map((alunoId) => ({
    alunoId,
    situacao: situacoes[alunoId] ?? 'PRESENTE',
    justificativa: situacoes[alunoId] === 'JUSTIFICADO' ? 'Atestado' : '',
  })),
  conteudo: '',
  atividades: '',
  observacao: '',
  tarefa: '',
  ...x,
});
const minhas = () => chamar<MinhasAulas>('GET', 'aulas/minhas');
const situacao = (a: Aula, id: number) => a.alunos.find((x) => x.id === id)!.situacao;

describe('frequência na API simulada', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    agora('14:10');
    b = bancoDeExemplos();
    // Os testes avançam meses: a troca periódica de senha tem os próprios testes.
    b.configuracao.seguranca.senhaValidade = 0;
    b.correcoes = [];
    entrar('professor');
  });
  afterEach(() => vi.useRealTimers());

  it('próxima aula: a de agora, depois a seguinte do dia, depois outro dia', () => {
    expect(minhas().proxima).toMatchObject({ turmaId: 1, data: HOJE, agora: true, alunos: 4 });
    chamar('POST', `turmas/1/aulas/${HOJE}`, envio());
    expect(minhas().proxima).toMatchObject({ turmaId: 3, data: HOJE, agora: false });
    agora('18:00');
    expect(minhas().proxima).toMatchObject({ turmaId: 2, data: '2027-03-11' });
    // A aula das 16h terminou sem chamada: vira pendência.
    expect(minhas().semRegistro.map((a) => [a.turmaId, a.data])).toEqual([
      [3, HOJE],
      [1, '2027-03-08'],
    ]);
  });

  it('próxima aula segue para o ano seguinte, se ele já estiver cadastrado', () => {
    agora('10:00', '2027-12-31');
    expect(minhas().proxima).toMatchObject({ turmaId: 1, data: '2028-01-03' });
    b.anos = b.anos.filter((a) => a.ano === 2027);
    expect(minhas().proxima).toBeNull();
  });

  it('na substituição, a aula é do substituto no período', () => {
    b.turmas[0].substituicoes = [
      { id: 1, titularId: 1, substitutoId: 3, inicio: HOJE, fim: HOJE, motivo: 'x', por: 'y' },
    ];
    expect(minhas().proxima!.turmaId).toBe(3);
    b.usuarios.find((u) => u.cargo === 'PROFESSOR')!.colaboradorId = 3;
    b.sessoes.find((s) => s.id === b.sessaoId)!.colaboradorId = 3;
    expect(minhas().proxima).toMatchObject({ turmaId: 1, substituindo: true });
    // O substituto não lança aula de fora do período.
    expect(falha(() => chamar('POST', 'turmas/1/aulas/2027-03-08', envio()))).toBe('sem_permissao');
    expect(falha(() => chamar('POST', `turmas/1/aulas/${HOJE}`, envio()))).toBe('aceitou');
  });

  it('salvar a chamada marca a aula como dada, mesmo sem conteúdo', () => {
    const a = chamar('POST', `turmas/1/aulas/${HOJE}`, envio({ 7: 'AUSENTE' }));
    expect(a.registro!.por).toBe('Daniel Nunes');
    expect(situacao(a, 7)).toBe('AUSENTE');
    expect(falha(() => chamar('POST', `turmas/1/aulas/${HOJE}`, envio()))).toBe('aula_registrada');
    const c = { conteudo: ' Unidade 3 ', atividades: '', observacao: '', tarefa: '' };
    expect(chamar('PUT', `turmas/1/aulas/${HOJE}/conteudo`, c).conteudo).toBe('Unidade 3');
  });

  it('recusa data futura, lista incompleta e justificada sem texto', () => {
    const enviar = (data: string, e: unknown) =>
      falha(() => chamar('POST', `turmas/1/aulas/${data}`, e));
    expect(enviar('2027-03-15', envio())).toBe('aula_futura');
    expect(enviar('2026-03-09', envio())).toBe('nao_encontrado');
    expect(enviar('2027-02-30', envio())).toBe('nao_encontrado');
    const e = envio();
    expect(enviar(HOJE, { ...e, presencas: e.presencas.slice(1) })).toBe('chamada_desatualizada');
    const semTexto = e.presencas.map((p) => ({ ...p, situacao: 'JUSTIFICADO' }));
    expect(enviar(HOJE, { ...e, presencas: semTexto })).toBe('dados_invalidos');
    expect(b.aulas.some((a) => a.turmaId === 1 && a.data === HOJE)).toBe(false);
  });

  it('a lista é a de quem estava na turma naquele dia', () => {
    b.turmas[0].vinculos[0].inicio = '2027-03-09';
    Object.assign(b.turmas[0].vinculos[1], { fim: HOJE, saida: 'RETIRADA' });
    const ids = (data: string) =>
      chamar('GET', `turmas/1/aulas/${data}`)
        .alunos.map((a) => a.id)
        .sort((x, y) => x - y);
    expect(ids(HOJE)).toEqual([1, 13, 19]);
    expect(ids('2027-03-08')).toEqual([7, 13, 19]);
  });

  it('justificada sai da conta; abaixo de 70% entra em alerta', () => {
    b.aulas = [];
    const dias = ['2027-02-22', '2027-02-24', '2027-03-01', '2027-03-03', '2027-03-08'];
    const faltas: Presenca[] = ['AUSENTE', 'JUSTIFICADO', 'PRESENTE', 'PRESENTE', 'PRESENTE'];
    dias.forEach((d, i) => chamar('POST', `turmas/1/aulas/${d}`, envio({ 7: faltas[i] })));
    const ver = (q = '') =>
      chamar<PainelFrequencia>('GET', `frequencia${q}`).alunos.find((a) => a.id === 7)!;
    expect(ver()).toMatchObject({
      presencas: 3,
      faltas: 1,
      justificadas: 1,
      percentual: 75,
      alerta: false,
    });
    expect(ver('?de=2027-02-22&ate=2027-03-01')).toMatchObject({ percentual: 50, alerta: true });
    expect(ver('?de=2027-03-09')).toMatchObject({ percentual: null, alerta: false });
    // Exatamente no limite não é alerta.
    b.parametros.alertaFrequencia = 75;
    expect(ver().alerta).toBe(false);
  });

  it('a frequência acompanha o aluno na transferência', () => {
    const antes = chamar<Aluno>('GET', 'alunos/3').frequencia[0];
    entrar('secretaria');
    chamar('POST', 'turmas/3/transferencias', { alunoId: 3, destinoId: 6 });
    expect(antes.presencas).toBeGreaterThan(0);
    expect(chamar<Aluno>('GET', 'alunos/3').frequencia).toEqual([antes]);
  });

  it('professor não recebe a frequência do outro idioma do aluno', () => {
    expect(chamar<Aluno>('GET', 'alunos/1').frequencia.map((f) => f.idioma)).toEqual(['Inglês']);
    entrar('secretaria');
    expect(chamar<Aluno>('GET', 'alunos/1').frequencia).toHaveLength(2);
  });

  it('correção do professor só vale depois de aprovada', () => {
    const url = `turmas/1/aulas/${HOJE}`;
    chamar('POST', url, envio({ 7: 'AUSENTE' }));
    const pedido = { ...envio(), motivo: 'Chegou atrasado' };
    expect(
      falha(() => chamar('POST', `${url}/correcoes`, envio({ 7: 'AUSENTE' }, { motivo: '' }))),
    ).toBe('correcao_vazia');
    const a = chamar('POST', `${url}/correcoes`, pedido);
    expect(situacao(a, 7)).toBe('AUSENTE');
    expect(a.correcoes[0]).toMatchObject({
      situacao: 'PENDENTE',
      mudancas: [{ aluno: 'Gabriela Souto', de: 'AUSENTE', para: 'PRESENTE' }],
    });
    expect(falha(() => chamar('POST', `${url}/correcoes`, pedido))).toBe('correcao_pendente');
    // Justificar o mesmo aluno agora deixaria o pedido sem sentido.
    expect(falha(() => chamar('POST', `${url}/justificativas`, { alunoId: 7, texto: 'x' }))).toBe(
      'correcao_pendente',
    );
    expect(falha(() => chamar('POST', 'correcoes/1', { aprovar: true }))).toBe('sem_permissao');

    entrar('coordenacao');
    expect(chamar<Correcao[]>('GET', 'correcoes')).toHaveLength(1);
    chamar('POST', 'correcoes/1', { aprovar: true });
    expect(situacao(chamar('GET', url), 7)).toBe('PRESENTE');
    expect(falha(() => chamar('POST', 'correcoes/1', { aprovar: false }))).toBe(
      'correcao_decidida',
    );
  });

  it('recusada não muda nada; coordenação corrige direto', () => {
    const url = `turmas/1/aulas/${HOJE}`;
    chamar('POST', url, envio({ 7: 'AUSENTE' }));
    chamar('POST', `${url}/correcoes`, { ...envio(), motivo: '' });
    entrar('coordenacao');
    chamar('POST', 'correcoes/1', { aprovar: false });
    expect(situacao(chamar('GET', url), 7)).toBe('AUSENTE');
    const a = chamar('POST', `${url}/correcoes`, { ...envio(), motivo: '' });
    expect(situacao(a, 7)).toBe('PRESENTE');
    expect(a.correcoes.map((c) => c.situacao)).toEqual(['APROVADA', 'RECUSADA']);
  });

  it('secretaria justifica falta sem aprovação, mas não faz chamada', () => {
    const url = `turmas/1/aulas/${HOJE}`;
    chamar('POST', url, envio({ 7: 'AUSENTE' }));
    entrar('secretaria');
    const j = (alunoId: number, texto: string) => () =>
      chamar('POST', `${url}/justificativas`, { alunoId, texto });
    expect(falha(j(7, ' '))).toBe('dados_invalidos');
    expect(falha(j(1, 'x'))).toBe('falta_inexistente');
    expect(situacao(j(7, 'Atestado')(), 7)).toBe('JUSTIFICADO');
    expect(falha(() => chamar('POST', 'turmas/1/aulas/2027-03-09', envio()))).toBe('sem_permissao');
    expect(falha(() => chamar('POST', `${url}/correcoes`, { ...envio(), motivo: '' }))).toBe(
      'sem_permissao',
    );
    expect(falha(() => chamar('DELETE', url))).toBe('sem_permissao');
  });

  it('coordenação exclui aula lançada no dia errado, com registro na turma', () => {
    chamar('POST', 'turmas/1/aulas/2027-03-09', envio());
    expect(chamar('GET', 'turmas/1/aulas/2027-03-09').foraDoDia).toBe(true);
    entrar('coordenacao');
    expect(chamar('DELETE', 'turmas/1/aulas/2027-03-09').registro).toBeNull();
    expect(b.turmas[0].movimentos.at(-1)).toMatchObject({
      tipo: 'AULA_EXCLUIDA',
      dados: { data: '2027-03-09' },
    });
  });

  it('turma de outro professor não aparece; turma encerrada só para consulta', () => {
    expect(falha(() => chamar('GET', 'turmas/4/aulas'))).toBe('nao_encontrado');
    expect(falha(() => chamar('GET', 'correcoes'))).toBe('sem_permissao');
    expect(chamar<PainelFrequencia>('GET', 'frequencia').turmas.map((t) => t.id)).toEqual([
      1, 2, 3,
    ]);
    entrar('secretaria');
    encerrar(b, b.turmas[0], 'Teste');
    entrar('professor');
    expect(chamar<AulasDaTurma>('GET', 'turmas/1/aulas').aulas.length).toBeGreaterThan(0);
    expect(falha(() => chamar('POST', `turmas/1/aulas/${HOJE}`, envio()))).toBe('turma_encerrada');
  });
});
