import { MinhasAulas } from '../app/features/frequencia/modelos';
import { PendenciasPlano } from '../app/features/planejamento/modelos';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos, CARGOS_PADRAO, migrar, permissoesDe, VERSAO_BANCO } from './dados';

let b: Banco;
const chamar = <T = unknown>(metodo: string, url: string, corpo: unknown = null) =>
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
const cargo = () => b.usuarios.find((u) => u.colaboradorId === 1)!;

beforeEach(() => {
  // Em janeiro ainda não há aula dada: a data não pode ser a de quando o teste roda.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-03-10T14:10:00'));
  b = bancoDeExemplos();
  // A turma 1 é desta pessoa; a 4, não.
  cargo().cargo = 'COORDENACAO_PROFESSOR';
});

afterEach(() => vi.useRealTimers());

describe('coordenação que dá aula', () => {
  it('tem tudo da coordenação na escola toda e, a mais, o que é de quem dá aula', () => {
    const coordena = permissoesDe(b, { cargo: 'COORDENACAO' });
    const aulas = permissoesDe(b, { cargo: 'COORDENACAO_PROFESSOR' });
    expect(aulas).toEqual({
      ...coordena,
      'chamada:registrar': 'PROPRIAS_TURMAS',
      'faltas:justificar': 'PROPRIAS_TURMAS',
      'planejamento:editar': 'PROPRIAS_TURMAS',
    });
    for (const p of ['chamada:registrar', 'planejamento:editar', 'faltas:justificar'])
      expect(coordena).not.toHaveProperty(p);
  });

  it('vê todas as turmas, mas só faz a chamada, justifica e planeja nas dela', () => {
    entrar('professor');
    expect(chamar<{ id: number }[]>('GET', 'turmas').map((t) => t.id)).toContain(4);
    const data = (t: number) => b.aulas.find((a) => a.turmaId === t)!.data;
    const aula = (t: number) =>
      chamar<{ podeJustificar: boolean }>('GET', `turmas/${t}/aulas/${data(t)}`);
    expect([aula(1).podeJustificar, aula(4).podeJustificar]).toEqual([true, false]);
    expect(falha(() => chamar('POST', `turmas/4/aulas/${data(4)}`, {}))).toBe('sem_permissao');
    expect(
      falha(() =>
        chamar('POST', `turmas/4/aulas/${data(4)}/justificativas`, { alunoId: 1, texto: 'x' }),
      ),
    ).toBe('sem_permissao');
    const plano = { conteudo: 'x', objetivos: '', atividades: '', material: '', vistos: 0 };
    expect(falha(() => chamar('PUT', `turmas/4/planos/${data(4)}`, plano))).toBe('sem_permissao');
    expect(falha(() => chamar('PUT', `turmas/1/planos/${data(1)}`, plano))).toBe('aceitou');
  });

  it('o início traz as aulas dela, e não as da escola', () => {
    entrar('professor');
    const { proxima, semRegistro } = chamar<MinhasAulas>('GET', 'aulas/minhas');
    const minhas = b.turmas.filter((t) => t.professorId === 1).map((t) => t.id);
    for (const a of [proxima, ...semRegistro]) if (a) expect(minhas).toContain(a.turmaId);
    entrar('coordenacao');
    expect(falha(() => chamar('GET', 'aulas/minhas'))).toBe('sem_permissao');
  });

  it('acompanha o planejamento de todos, e só é cobrada pelo das próprias turmas', () => {
    b.planos = [];
    entrar('professor');
    const { faltam } = chamar<PendenciasPlano>('GET', 'planejamento/pendencias');
    const minhas = b.turmas.filter((t) => t.professorId === 1).map((t) => t.id);
    expect(faltam.some((f) => !minhas.includes(f.turmaId))).toBe(true);
    for (const f of faltam) expect(f.podePlanejar).toBe(minhas.includes(f.turmaId));
    chamar('GET', 'notificacoes');
    const cobradas = b.notificacoes
      .filter((n) => n.colaboradorId === 1 && n.texto === 'SEM_PLANO')
      .map((n) => Number(n.rota!.split('/')[2]));
    expect(cobradas.length).toBeGreaterThan(0);
    for (const t of cobradas) expect(minhas).toContain(t);
  });

  it('exige ficha em Professores', () => {
    entrar('direcao');
    const mudar = (id: number, c: string) =>
      falha(() =>
        chamar('PUT', `usuarios/${id}`, {
          email: `x${id}@demo.example`,
          usuario: '',
          cargo: c,
          senha: 'demo-cca-2027',
        }),
      );
    expect(mudar(5, 'COORDENACAO_PROFESSOR')).toBe('cargo_exige_professor');
    expect(mudar(1, 'COORDENACAO')).toBe('aceitou');
    expect(mudar(1, 'COORDENACAO_PROFESSOR')).toBe('aceitou');
  });

  it('quem já usava o sistema ganha o cargo com o que a escola tinha escolhido', () => {
    b.versao = 31;
    delete (b.cargos as Partial<Banco['cargos']>).COORDENACAO_PROFESSOR;
    b.cargos.COORDENACAO.permissoes = ['turmas:ver', 'comunicados:editar'];
    const novo = migrar(b)!;
    expect(novo.versao).toBe(VERSAO_BANCO);
    expect(novo.cargos.COORDENACAO.permissoes).toEqual([
      'turmas:ver',
      'comunicados:editar',
      'thematic:ver',
      'thematic:marcar',
      'solicitacoes:ver',
    ]);
    expect(novo.cargos.COORDENACAO_PROFESSOR.permissoes).toEqual(
      expect.arrayContaining(['turmas:ver', 'comunicados:editar', 'chamada:registrar']),
    );
    expect(CARGOS_PADRAO.COORDENACAO.permissoes).not.toContain('chamada:registrar');
  });
});
