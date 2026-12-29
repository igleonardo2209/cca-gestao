import { Aluno } from '../app/features/alunos/modelos';
import { Anotacoes } from '../app/features/alunos/anotacoes-modelos';
import { Lancamento } from '../app/features/avaliacoes/modelos';
import { Aula } from '../app/features/frequencia/modelos';
import { Entrega, TarefasDaTurma } from '../app/features/frequencia/tarefas';
import { responder } from './api-simulada';
import { Banco, bancoInicial, migrar, VERSAO_BANCO } from './dados';

let b: Banco;
const HOJE = '2027-03-10';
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
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${HOJE}T14:10:00`));
  b = bancoInicial();
  entrar('professor');
});
afterEach(() => vi.useRealTimers());

describe('tarefa de casa', () => {
  const url = `turmas/1/aulas/${HOJE}`;
  const conferir = (
    entregas: Record<number, Entrega>,
    origem = chamar('GET', url).tarefaAnterior!.data,
  ) =>
    chamar('PUT', `${url}/tarefa`, {
      origem,
      entregas: Object.entries(entregas).map(([id, situacao]) => ({
        alunoId: Number(id),
        situacao,
      })),
    });
  const zerar = () => b.aulas.forEach((a) => (a.entregas = []));
  const resumo = (id: number) =>
    chamar<Aluno>('GET', `alunos/${id}`).notas.find((n) => n.chave === '1')!.tarefas;

  it('a tarefa passada numa aula é conferida na seguinte, antes ou depois da chamada', () => {
    zerar();
    const { tarefaAnterior } = chamar('GET', url);
    expect(tarefaAnterior).toMatchObject({ data: '2027-03-03', podeConferir: true });
    expect(tarefaAnterior!.alunos).toHaveLength(4);
    conferir({ 1: 'FEZ', 7: 'PARTE', 13: 'NAO_FEZ' });
    const alunos = chamar('GET', url).tarefaAnterior!.alunos;
    expect(alunos.find((a) => a.id === 7)!.situacao).toBe('PARTE');
    expect(alunos.find((a) => a.id === 19)!.situacao).toBeNull();
    expect(resumo(1)).toEqual({ feitas: 1, parte: 0, naoFeitas: 0 });
    // Sem marcação não conta contra o aluno.
    expect(resumo(19)).toBeNull();
    const nota = chamar<Lancamento>('GET', 'turmas/1/notas/1');
    expect(nota.alunos.find((a) => a.id === 13)!.tarefas).toEqual({
      feitas: 0,
      parte: 0,
      naoFeitas: 1,
    });

    const r = chamar('POST', url, {
      presencas: [1, 7, 13, 19].map((alunoId) => ({
        alunoId,
        situacao: alunoId === 7 ? 'AUSENTE' : 'PRESENTE',
        justificativa: '',
      })),
      conteudo: '',
      atividades: '',
      observacao: '',
      paginas: null,
      tarefa: ' Página 40 ',
    });
    expect(r.tarefa).toBe('Página 40');
    expect(r.tarefaAnterior!.alunos.find((a) => a.id === 7)!.faltou).toBe(true);
    // A nova só é conferida na próxima aula.
    expect(chamar('GET', 'turmas/1/aulas/2027-03-15').tarefaAnterior).toMatchObject({
      data: HOJE,
      texto: 'Página 40',
      podeConferir: false,
    });
  });

  it('recusa aluno de fora, repetido, tarefa trocada, data futura e quem não dá aula à turma', () => {
    expect(falha(() => conferir({ 5: 'FEZ' }))).toBe('dados_invalidos');
    expect(falha(() => conferir({ 1: 'X' as Entrega }))).toBe('dados_invalidos');
    expect(falha(() => conferir({ 1: 'FEZ' }, '2027-03-01'))).toBe('tarefa_desatualizada');
    const futura = { origem: '2027-03-03', entregas: [] };
    expect(falha(() => chamar('PUT', 'turmas/1/aulas/2027-03-15/tarefa', futura))).toBe(
      'aula_futura',
    );
    entrar('secretaria');
    expect(falha(() => conferir({ 1: 'FEZ' }))).toBe('sem_permissao');
  });

  it('histórico da turma: por tarefa e por aluno, com quem mais deixou de fazer primeiro', () => {
    zerar();
    const historico = () => chamar<TarefasDaTurma>('GET', 'turmas/1/tarefas');
    const [ultima, anterior] = historico().tarefas;
    // A última ainda não teve aula depois; a de antes já podia ter sido conferida.
    expect(ultima).toMatchObject({ data: '2027-03-03', aulaSeguinte: null, conferida: false });
    expect(anterior).toMatchObject({ aulaSeguinte: '2027-03-03', conferida: false });
    conferir({ 1: 'FEZ', 7: 'PARTE', 13: 'NAO_FEZ' });
    const h = historico();
    expect(h.tarefas[0]).toMatchObject({ conferida: true, feitas: 1, parte: 1, naoFeitas: 1 });
    expect(h.alunos.map((a) => a.id)).toEqual([13, 7, 1, 19]);
    expect(h.alunos.at(-1)!.resumo).toBeNull();
    expect(h.podeConferir).toBe(true);
    entrar('secretaria');
    expect(historico().podeConferir).toBe(false);
  });

  it('aula sem tarefa não pede conferência', () => {
    b.aulas.filter((a) => a.turmaId === 1).at(-1)!.tarefa = '';
    expect(chamar('GET', url).tarefaAnterior).toBeNull();
  });
});

describe('observações do professor sobre o aluno', () => {
  const listar = () => chamar<Anotacoes>('GET', 'alunos/1/anotacoes');
  const escrever = (texto: string) => chamar<Anotacoes>('POST', 'alunos/1/anotacoes', { texto });

  it('quem escreveu edita e exclui; o colega só lê', () => {
    expect(falha(() => escrever('  '))).toBe('dados_invalidos');
    expect(falha(() => escrever('x'.repeat(1001)))).toBe('dados_invalidos');
    const [nova, coordenacao, propria] = escrever(' Leu em voz alta. ').lista;
    expect(nova).toMatchObject({
      texto: 'Leu em voz alta.',
      por: 'Daniel Nunes',
      podeEditar: true,
    });
    expect(coordenacao).toMatchObject({ podeEditar: false, podeExcluir: false });
    expect(propria.podeExcluir).toBe(true);
    const doOutro = `alunos/1/anotacoes/${coordenacao.id}`;
    expect(falha(() => chamar('PUT', doOutro, { texto: 'x' }))).toBe('sem_permissao');
    expect(falha(() => chamar('DELETE', doOutro))).toBe('sem_permissao');
    const r = chamar<Anotacoes>('PUT', `alunos/1/anotacoes/${nova.id}`, { texto: 'Leu bem.' });
    expect(r.lista[0]).toMatchObject({ texto: 'Leu bem.' });
    expect(r.lista[0].editadaEm).not.toBeNull();
    // A anotação é de outro aluno: não se alcança pelo endereço deste.
    expect(falha(() => chamar('DELETE', `alunos/7/anotacoes/${nova.id}`))).toBe('nao_encontrado');

    entrar('coordenacao');
    expect(listar().lista[0]).toMatchObject({ podeEditar: false, podeExcluir: true });
    chamar('DELETE', `alunos/1/anotacoes/${nova.id}`);
    expect(listar().lista).toHaveLength(2);
  });

  it('secretaria não vê, e o professor só alcança os próprios alunos', () => {
    expect(falha(() => chamar('GET', 'alunos/5/anotacoes'))).toBe('nao_encontrado');
    entrar('secretaria');
    expect(falha(listar)).toBe('sem_permissao');
    // Não vaza pela ficha.
    expect(JSON.stringify(chamar('GET', 'alunos/1'))).not.toContain('Participa bem');
  });

  it('a auditoria registra sem o texto; a cópia da LGPD leva tudo; anonimizar apaga', () => {
    escrever('texto-reservado');
    const { id } = listar().lista[0];
    chamar('PUT', `alunos/1/anotacoes/${id}`, { texto: 'texto-reservado-2' });
    expect(b.auditoria.filter((x) => x.rota === '/alunos/1').map((x) => x.acao)).toEqual([
      'CRIOU',
      'ALTEROU',
    ]);
    expect(JSON.stringify(b.auditoria)).not.toContain('texto-reservado');

    entrar('direcao');
    const alvo = { tipo: 'alunos', id: 1 };
    const secoes = chamar<{ id: string; linhas: unknown[][] }[]>('POST', 'lgpd/exportacao', alvo);
    expect(JSON.stringify(secoes.find((s) => s.id === 'anotacoes'))).toContain('texto-reservado-2');
    expect(secoes.find((s) => s.id === 'tarefas')!.linhas.length).toBeGreaterThan(0);

    chamar('POST', 'alunos/1/situacao', { situacao: 'INATIVO' });
    chamar('POST', 'lgpd/anonimizacao', { ...alvo, senha: 'demo-cca-2027', palavra: 'ANONIMIZAR' });
    expect(JSON.stringify(b)).not.toContain('texto-reservado');
    expect(listar()).toEqual({ podeEscrever: false, lista: [] });
    expect(falha(() => escrever('x'))).toBe('anonimizado');
  });

  it('quem já usava a demonstração mantém os dados e as permissões que escolheu', () => {
    const antiga = structuredClone(b) as Partial<Banco> & Banco;
    antiga.versao = 19;
    delete (antiga as Partial<Banco>).anotacoes;
    for (const a of antiga.aulas) {
      delete (a as Partial<typeof a>).tarefa;
      delete (a as Partial<typeof a>).entregas;
    }
    antiga.cargos.PROFESSOR.permissoes = ['alunos:ver', 'frequencia:ver'];
    antiga.cargos.COORDENACAO.permissoes = ['turmas:ver'];
    antiga.turmas[0].nome = 'Nome da escola';
    b = migrar(antiga)!;
    expect(b.versao).toBe(VERSAO_BANCO);
    expect(b.turmas[0].nome).toBe('Nome da escola');
    expect(b.cargos.PROFESSOR.permissoes).toEqual([
      'alunos:ver',
      'frequencia:ver',
      'anotacoes:ver',
      'anotacoes:escrever',
    ]);
    expect(b.cargos.COORDENACAO.permissoes).toEqual(['turmas:ver']);
    expect(chamar('GET', `turmas/1/aulas/${HOJE}`).tarefaAnterior).toBeNull();
    expect(chamar<Aluno>('GET', 'alunos/1').notas[0].tarefas).toBeNull();
    expect(listar().lista).toEqual([]);
  });
});
