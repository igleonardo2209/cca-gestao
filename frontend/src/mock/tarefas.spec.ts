import { LIVRO_A_DEFINIR } from '../app/features/materiais/modelos';
import { Aluno } from '../app/features/alunos/modelos';
import { Anotacoes } from '../app/features/alunos/anotacoes-modelos';
import { Boletim, Lancamento } from '../app/features/avaliacoes/modelos';
import { Aula } from '../app/features/frequencia/modelos';
import { Entrega, TarefasDaTurma } from '../app/features/frequencia/tarefas';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos, migrar, VERSAO_BANCO } from './dados';
import { comDivisaoDoProfessor } from './espacio-dividido';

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
  b = bancoDeExemplos();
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
    const nota = chamar<Lancamento>('GET', 'turmas/1/notas/2');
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
      tarefa: ' Capricho na letra ',
      tarefaPaginas: { de: 40, ate: 42 },
      tarefaUnidade: 5,
    });
    expect(r).toMatchObject({
      tarefa: 'Capricho na letra',
      tarefaPaginas: { de: 40, ate: 42 },
      tarefaUnidade: 5,
    });
    expect(r.tarefaAnterior!.alunos.find((a) => a.id === 7)!.faltou).toBe(true);
    // A nova só é conferida na próxima aula.
    expect(chamar('GET', 'turmas/1/aulas/2027-03-15').tarefaAnterior).toMatchObject({
      data: HOJE,
      texto: 'Capricho na letra',
      unidade: 5,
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

  describe('nota do critério', () => {
    /** Uma aula por marca, todas com tarefa da unidade 1, e nenhuma nota digitada. */
    const passar = (marcas: (Entrega | null)[], unidade = 1, alunoId = 1) => {
      const modelo = b.aulas.find((a) => a.turmaId === 1)!;
      b.aulas = b.aulas.filter((a) => a.turmaId !== 1);
      marcas.forEach((m, i) =>
        b.aulas.push({
          ...structuredClone(modelo),
          data: `2027-02-0${i + 1}`,
          tarefaUnidade: unidade,
          entregas: m ? [{ alunoId, situacao: m }] : [],
        }),
      );
    };
    const boletim = () => chamar<Boletim>('GET', 'turmas/1/boletins/1');
    const workbook = (prova = 0) =>
      boletim().criterios.find((c) => c.nome === 'Workbook')!.notas[prova].valor;
    const lancamento = (prova = 1) => chamar<Lancamento>('GET', `turmas/1/notas/${prova}`);
    const celula = () => {
      const l = lancamento();
      const i = l.avaliacoes.findIndex((a) => a.criterio === 'Workbook');
      return { x: l.avaliacoes[i], c: l.alunos.find((a) => a.id === 1)!.celulas[i] };
    };
    const digitar = (valor: number | null) => {
      const { x, c } = celula();
      chamar('PUT', 'turmas/1/notas/1', [
        { avaliacaoId: x.id, criterio: 'Workbook', alunoId: 1, anterior: c.valor, valor },
      ]);
    };
    beforeEach(() => Object.assign(b, { avaliacoes: [], notas: [] }));

    it('fez tudo ganha o total; em parte vale metade; sem marcação fica fora da conta', () => {
      passar(['FEZ', 'FEZ', 'FEZ', 'FEZ', 'FEZ']);
      expect(workbook()).toBe(15);
      passar(['FEZ', 'FEZ', 'FEZ', 'FEZ', 'NAO_FEZ']);
      expect(workbook()).toBe(12);
      passar(['FEZ', 'FEZ', 'FEZ', 'FEZ', 'PARTE']);
      expect(workbook()).toBe(13.5);
      passar(['FEZ', 'FEZ', 'FEZ', 'FEZ', null]);
      expect(workbook()).toBe(15);
      passar(['NAO_FEZ', 'NAO_FEZ']);
      expect(workbook()).toBe(0);
      passar(['FEZ', 'NAO_FEZ', 'NAO_FEZ']);
      expect(workbook()).toBe(5);
      passar([null, null]);
      expect(workbook()).toBeNull();
    });

    it('cada tarefa conta só na prova da unidade dela, e entra no total', () => {
      passar(['FEZ'], 4);
      expect([workbook(0), workbook(1)]).toEqual([null, 15]);
      expect(boletim().resultados[1]).toMatchObject({ total: 15, situacao: 'PARCIAL' });
      b.aulas.forEach((a) => (a.tarefaUnidade = null));
      expect(workbook(1)).toBeNull();
    });

    it('a nota do professor vale mais; apagar volta para a conta, e tudo fica registrado', () => {
      passar(['FEZ', 'NAO_FEZ']);
      expect(celula().c).toMatchObject({ valor: null, calculada: 7.5 });
      digitar(14);
      expect(workbook()).toBe(14);
      expect(celula().c).toMatchObject({ valor: 14, calculada: 7.5 });
      digitar(null);
      expect(workbook()).toBe(7.5);
      expect(b.alteracoes.map(({ de, para }) => [de, para])).toEqual([
        [7.5, 14],
        [14, 7.5],
      ]);
    });

    it('no Espacio Joven usa os pontos que o professor deu ao libro de ejercicios', () => {
      comDivisaoDoProfessor(b);
      entrar('direcao');
      const alunoId = b.turmas.find((t) => t.id === 5)!.vinculos[0].alunoId;
      b.aulas = b.aulas.filter((a) => a.turmaId !== 5);
      const modelo = b.aulas[0];
      for (const [i, situacao] of (['FEZ', 'PARTE'] as const).entries())
        b.aulas.push({
          ...structuredClone(modelo),
          turmaId: 5,
          data: `2027-02-0${i + 1}`,
          tarefaUnidade: 1,
          entregas: [{ alunoId, situacao }],
        });
      const nota = () =>
        chamar<Boletim>('GET', `turmas/5/boletins/${alunoId}`).criterios.find(
          (c) => c.nome === 'Libro de ejercicios',
        )!.notas[0].valor;
      expect(nota()).toBeNull();
      const partes = ['Thematic Class', 'Libro de ejercicios', 'Participação'];
      chamar(
        'PUT',
        'turmas/5/notas/1/divisao',
        partes.map((criterio, i) => ({ criterio, pontos: [20, 12, 10][i] })),
      );
      expect(nota()).toBe(9);
    });

    it('com as notas finalizadas, a tarefa que conta nelas não muda mais', () => {
      const f = b.turmas.find((t) => t.id === 1)!.fechamento;
      expect(chamar('GET', url).tarefaAnterior!.podeConferir).toBe(true);
      f.finalizada = { por: 'x', em: HOJE };
      expect(chamar('GET', url).tarefaAnterior!.podeConferir).toBe(false);
      expect(falha(() => conferir({ 1: 'NAO_FEZ' }))).toBe('tarefa_livro_fechado');
      const { conteudo, atividades, observacao, tarefa, tarefaPaginas, tarefaUnidade } = chamar(
        'GET',
        'turmas/1/aulas/2027-03-01',
      );
      const e = { conteudo, atividades, observacao, tarefa, tarefaPaginas, paginas: null };
      const gravar = (x: object) => chamar('PUT', 'turmas/1/aulas/2027-03-01/conteudo', x);
      expect(falha(() => gravar({ ...e, tarefaUnidade: 1 }))).toBe('tarefa_livro_fechado');
      // O resto da aula continua podendo ser corrigido.
      expect(gravar({ ...e, tarefaUnidade, conteudo: 'Revisão' }).conteudo).toBe('Revisão');
      entrar('direcao');
      expect(falha(() => chamar('DELETE', 'turmas/1/aulas/2027-03-01'))).toBe(
        'tarefa_livro_fechado',
      );
    });
  });

  it('a tarefa pede unidade do livro e páginas em ordem, e a unidade vem da última', () => {
    expect(chamar('GET', url)).toMatchObject({ tarefaUnidade: 4, unidades: 16 });
    const e = {
      presencas: [1, 7, 13, 19].map((alunoId) => ({
        alunoId,
        situacao: 'PRESENTE',
        justificativa: '',
      })),
      conteudo: '',
      atividades: '',
      observacao: '',
      paginas: null,
      tarefa: '',
      tarefaPaginas: { de: 8, ate: 8 },
      tarefaUnidade: 5,
    };
    const registrar = (x: object) => chamar('POST', url, { ...e, ...x });
    for (const ruim of [
      { tarefaUnidade: null },
      { tarefaUnidade: 17 },
      { tarefaUnidade: 1.5 },
      { tarefaPaginas: { de: 9, ate: 8 } },
      { tarefaPaginas: { de: 0, ate: 8 } },
    ])
      expect(falha(() => registrar(ruim))).toBe('dados_invalidos');
    // Só com páginas já é tarefa; sem nada, a unidade não é guardada.
    registrar({});
    expect(chamar('GET', 'turmas/1/aulas/2027-03-15')).toMatchObject({ tarefaUnidade: 5 });
    expect(chamar('GET', 'turmas/1/aulas/2027-03-15').tarefaAnterior).toMatchObject({ unidade: 5 });
    chamar('PUT', `${url}/conteudo`, { ...e, tarefaPaginas: null });
    expect(b.aulas.at(-1)).toMatchObject({ tarefaUnidade: null, tarefaPaginas: null });
  });

  it('aula sem tarefa não pede conferência', () => {
    Object.assign(b.aulas.filter((a) => a.turmaId === 1).at(-1)!, {
      tarefa: '',
      tarefaPaginas: null,
    });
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

  it('secretaria só lê, e o professor só alcança os próprios alunos', () => {
    expect(falha(() => chamar('GET', 'alunos/5/anotacoes'))).toBe('nao_encontrado');
    entrar('secretaria');
    const { podeEscrever, lista } = listar();
    expect(podeEscrever).toBe(false);
    expect(lista).toHaveLength(2);
    expect(lista.some((x) => x.podeEditar || x.podeExcluir)).toBe(false);
    expect(falha(() => chamar('POST', 'alunos/1/anotacoes', { texto: 'x' }))).toBe('sem_permissao');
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
      'reposicoes:marcar',
      'tv:ver',
      'champions:ver',
      'champions:lancar',
      'gerador:ver',
      'gerador:editar',
      'clube:ver',
      'clube:marcar',
      'solicitacoes:ver',
    ]);
    expect(b.cargos.COORDENACAO.permissoes).toEqual([
      'turmas:ver',
      'tv:ver',
      'champions:ver',
      'champions:lancar',
      'gerador:ver',
      'gerador:editar',
      'clube:ver',
      'clube:marcar',
      'thematic:ver',
      'thematic:marcar',
      'solicitacoes:ver',
    ]);
    expect(chamar('GET', `turmas/1/aulas/${HOJE}`).tarefaAnterior).toBeNull();
    expect(chamar<Aluno>('GET', 'alunos/1').notas[0].tarefas).toBeNull();
    expect(listar().lista).toEqual([]);
  });

  it('da versão publicada, nenhuma nota muda até o professor escolher a unidade', () => {
    const antiga = structuredClone(b);
    antiga.versao = 20;
    for (const a of antiga.aulas) {
      delete (a as Partial<typeof a>).tarefaPaginas;
      delete (a as Partial<typeof a>).tarefaUnidade;
    }
    for (const x of [
      ...antiga.livros.map((l) => l.ativo),
      ...antiga.turmas.map((t) => t.avaliacao),
    ])
      x?.criterios.forEach((c) => delete c.tarefas);
    b = migrar(antiga)!;
    expect(b.versao).toBe(VERSAO_BANCO);
    const comTarefas = (id: number) =>
      b.turmas.find((t) => t.id === id)!.avaliacao!.criterios.filter((c) => c.tarefas);
    expect([1, 4, 5].flatMap(comTarefas).map((c) => c.nome)).toEqual([
      'Workbook',
      'Workbook',
      'Libro de ejercicios',
    ]);
    const l = chamar<Lancamento>('GET', 'turmas/1/notas/2');
    expect(l.alunos.every((a) => a.celulas.every((c) => c.calculada === null))).toBe(true);
    const url = 'turmas/1/aulas/2027-03-01';
    const a = chamar('GET', url);
    expect(a.tarefaUnidade).toBeNull();
    // Corrigir outra coisa não obriga a escolher; escolhendo, passa a contar.
    chamar('PUT', `${url}/conteudo`, { ...a, conteudo: 'Outro' });
    chamar('PUT', `${url}/conteudo`, { ...a, tarefaUnidade: 3 });
    const depois = chamar<Lancamento>('GET', 'turmas/1/notas/2');
    expect(depois.alunos.some((x) => x.celulas.some((c) => c.calculada !== null))).toBe(true);
  });

  it('da versão 21: secretaria vê observações, livros infantis são completados e o resto fica', () => {
    const antiga = structuredClone(b);
    antiga.versao = 21;
    antiga.cargos.SECRETARIA.permissoes = ['alunos:ver'];
    const infantil = (x: Banco, id: number) => x.livros.find((l) => l.id === id)!;
    const deFabrica = (id: number, pontos: number) =>
      Object.assign(infantil(antiga, id), {
        ativo: null,
        rascunho: {
          versao: 1,
          unidades: null,
          unidadesPorProva: null,
          mediaMinima: 60,
          criterios: [{ nome: 'Prova escrita', pontos, minimo: null }],
        },
      });
    for (const id of [7, 10]) deFabrica(id, 20);
    for (const id of [8, 12]) deFabrica(id, 60);
    // Estes a equipe já tinha mexido.
    infantil(antiga, 10).rascunho!.criterios[0].pontos = 45;
    infantil(antiga, 12).rascunho!.unidades = 10;
    Object.assign(antiga.turmas[0], { livroId: 7, avaliacao: null });
    const aulas = structuredClone(antiga.aulas);
    b = migrar(antiga)!;
    expect(b.cargos.SECRETARIA.permissoes).toEqual([
      'alunos:ver',
      'anotacoes:ver',
      'tv:ver',
      'champions:ver',
      'champions:lancar',
      'tv:editar',
      'champions:editar',
      'gerador:ver',
      'gerador:editar',
      'clube:ver',
      'clube:marcar',
      'solicitacoes:ver',
      'materiais:pdf',
    ]);
    for (const id of [7, 8]) {
      expect(infantil(b, id).ativo).toEqual(infantil(bancoDeExemplos(), id).ativo);
      expect(infantil(b, id).rascunho).toBeNull();
    }
    expect(b.turmas[0].avaliacao).toEqual(infantil(b, 7).ativo);
    expect(infantil(b, 10)).toMatchObject({
      ativo: null,
      rascunho: { unidades: null, criterios: [{ pontos: 45 }] },
    });
    expect(infantil(b, 12)).toMatchObject({ ativo: null, rascunho: { unidades: 10 } });
    // As unidades que os professores já escolheram continuam.
    expect(b.aulas).toEqual(aulas);
  });

  it.each([
    ['Guess What', [20, 30, 30, 20], 8],
    ['Global Changer', [60, 10, 20, 10], 24],
  ])(
    '%s: pontos %j, mínimo %i, uma prova por unidade e workbook pelas tarefas',
    (colecao, pontos, minimo) => {
      const livros = bancoDeExemplos().livros.filter((l) => l.colecao === colecao);
      expect(livros).toHaveLength(3);
      for (const { ativo } of livros) {
        expect(ativo).toMatchObject({ unidades: 8, unidadesPorProva: 1, mediaMinima: 60 });
        expect(ativo!.criterios.map((c) => [c.nome, c.pontos, c.minimo, !!c.tarefas])).toEqual([
          ['Prova escrita', pontos[0], minimo, false],
          ['Thematic Class', pontos[1], null, false],
          ['Workbook', pontos[2], null, true],
          ['Participação', pontos[3], null, false],
        ]);
      }
    },
  );

  it('Pippa and Pop: 9 unidades sem prova, só com o total de 60 para passar', () => {
    const volumes = bancoDeExemplos().livros.filter((l) => l.colecao === 'Pippa and Pop');
    expect(volumes.map((l) => [l.id, l.nome, l.proximoId])).toEqual([
      [18, 'Pippa and Pop I', 19],
      [19, 'Pippa and Pop II', 20],
      [20, 'Pippa and Pop III', null],
    ]);
    const { ativo } = volumes[0];
    expect(volumes.every((l) => JSON.stringify(l.ativo) === JSON.stringify(ativo))).toBe(true);
    expect(ativo).toMatchObject({ unidades: 9, unidadesPorProva: 1, mediaMinima: 60 });
    expect(ativo!.criterios.map((c) => [c.nome, c.pontos, c.minimo, !!c.tarefas])).toEqual([
      ['Participação', 20, null, false],
      ['Comportamento', 40, null, false],
      ['Workbook', 30, null, true],
      ['Atividade extra', 10, null, false],
    ]);
    Object.assign(b.turmas[0], { livroId: 18, avaliacao: ativo });
    b.avaliacoes = b.avaliacoes.filter((a) => a.turmaId !== 1);
    b.aulas.forEach((a) => Object.assign(a, { tarefaUnidade: null }));
    const l = chamar<Lancamento>('GET', 'turmas/1/notas/9');
    expect(l.provas).toHaveLength(9);
    const lancar = (alunoId: number, valores: number[]) =>
      l.avaliacoes.map(({ id: avaliacaoId, criterio }, i) => ({
        avaliacaoId,
        criterio,
        alunoId,
        anterior: null,
        valor: valores[i],
      }));
    const fim = chamar<Lancamento>('PUT', 'turmas/1/notas/9', [
      ...lancar(1, [20, 5, 30, 5]),
      ...lancar(7, [10, 9, 30, 10]),
    ]);
    const doAluno = (id: number) => fim.alunos.find((a) => a.id === id)!;
    expect(doAluno(1)).toMatchObject({ total: 60, situacao: 'ATINGIU', abaixo: [] });
    expect(doAluno(7)).toMatchObject({ total: 59, situacao: 'RECUPERACAO', abaixo: [] });
  });

  it('da versão 27: entra o Pippa and Pop, menos para quem já cadastrou o seu', () => {
    const antiga = structuredClone(b);
    antiga.versao = 27;
    antiga.livros = antiga.livros.filter((l) => l.colecao !== 'Pippa and Pop');
    const propria = structuredClone(antiga);
    propria.livros[0].nome = 'Pippa 1';
    const novo = migrar(antiga)!;
    const conhecidos = (x: Banco) => x.livros.filter((l) => l.nome !== LIVRO_A_DEFINIR);
    expect(conhecidos(novo)).toHaveLength(20);
    expect(conhecidos(novo).at(-1)).toMatchObject({ id: 20, nome: 'Pippa and Pop III' });
    expect(conhecidos(migrar(propria)!)).toHaveLength(17);
  });
});
