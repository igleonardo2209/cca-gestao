import { Aluno } from '../app/features/alunos/modelos';
import {
  Boletim,
  Lancamento,
  NotasDaTurma,
  PainelNotas,
  ResultadoProva,
} from '../app/features/avaliacoes/modelos';
import { responder } from './api-simulada';
import { arredondar, notaDoCriterio, resultadoDaProva, resultadoDoLivro } from './calculo-notas';
import { Banco, bancoDeExemplos, migrar, VERSAO_BANCO } from './dados';
import { comDivisaoDoProfessor } from './espacio-dividido';
import { encerrar } from './turmas';

let b: Banco;
const chamar = <T = Lancamento>(metodo: string, url: string, corpo: unknown = null) =>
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
const HOJE = '2027-03-10';
const NOMES = ['Prova escrita', 'Prova oral', 'Thematic Class', 'Workbook', 'Participação'];
/** Lança os cinco critérios do Interchange de uma vez, para o aluno. */
const lancar = (alunoId: number, valores: (number | null)[], prova = 1, turma = 1) => {
  const atual = chamar('GET', `turmas/${turma}/notas/${prova}`);
  const linha = atual.alunos.find((a) => a.id === alunoId)!;
  return chamar(
    'PUT',
    `turmas/${turma}/notas/${prova}`,
    valores.map((valor, i) => ({
      avaliacaoId: atual.avaliacoes[i].id,
      criterio: atual.avaliacoes[i].criterio,
      alunoId,
      anterior: linha.celulas[i].valor,
      valor,
    })),
  );
};
const doAluno = (l: Lancamento, id: number) => l.alunos.find((a) => a.id === id)!;
const recuperar = (alunoId: number, avaliacaoId: number, valor: number, turma = 1, x = {}) =>
  chamar('POST', `turmas/${turma}/notas/1/recuperacoes`, {
    alunoId,
    avaliacaoId,
    valor,
    data: HOJE,
    ...x,
  });

describe('cálculo de notas', () => {
  const nota = (valor: number | null, minimo: number | null = null, completa = valor !== null) => ({
    nome: 'x',
    valor,
    minimo,
    completa,
  });

  it('converte e pondera as avaliações do mesmo critério', () => {
    expect(notaDoCriterio([{ maximo: 10, peso: 1, melhor: 8 }], 25).valor).toBe(20);
    const duas = [
      { maximo: 10, peso: 1, melhor: 10 },
      { maximo: 20, peso: 3, melhor: 10 },
    ];
    expect(notaDoCriterio(duas, 20)).toEqual({ valor: 12.5, completa: true });
    expect(notaDoCriterio([duas[0], { ...duas[1], melhor: null }], 20)).toEqual({
      valor: 20,
      completa: false,
    });
    expect(notaDoCriterio([{ maximo: 3, peso: 1, melhor: 1 }], 25).valor).toBe(8.33);
    expect(arredondar(1.005)).toBe(1.01);
  });

  it('julga o limite exato: 60 e o mínimo do critério passam', () => {
    expect(resultadoDaProva([nota(16, 16), nota(44)], 60).situacao).toBe('ATINGIU');
    expect(resultadoDaProva([nota(16, 16), nota(43.99)], 60).situacao).toBe('RECUPERACAO');
    expect(resultadoDaProva([nota(15.99, 16), nota(75)], 60).situacao).toBe('RECUPERACAO');
  });

  it('nota que falta não vale zero', () => {
    expect(resultadoDaProva([nota(20, 16), nota(null)], 60).situacao).toBe('PARCIAL');
    expect(resultadoDaProva([nota(10, 16), nota(null)], 60).situacao).toBe('RECUPERACAO');
    expect(resultadoDaProva([nota(null)], 60).situacao).toBe('SEM_NOTAS');
  });

  it('média do livro usa só provas completas e se diz parcial', () => {
    const p = (total: number, completa = true): ResultadoProva => ({
      total,
      completa,
      abaixo: [],
      situacao: completa ? 'ATINGIU' : 'PARCIAL',
    });
    expect(resultadoDoLivro([p(80), p(71)])).toEqual({
      media: 75.5,
      parcial: false,
      situacao: 'MEDIA_ATINGIDA',
    });
    expect(resultadoDoLivro([p(80), p(20, false)])).toEqual({
      media: 80,
      parcial: true,
      situacao: 'EM_ANDAMENTO',
    });
  });
});

describe('notas na API simulada', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(`${HOJE}T14:10:00`));
    b = bancoDeExemplos();
    entrar('professor');
  });
  afterEach(() => vi.useRealTimers());
  const limpar = () => Object.assign(b, { avaliacoes: [], notas: [] });

  it('as lacunas seguem o livro: 8 no Interchange, 12 no Passages', () => {
    entrar('direcao');
    expect(chamar<NotasDaTurma>('GET', 'turmas/1/notas').provas).toHaveLength(8);
    expect(chamar<NotasDaTurma>('GET', 'turmas/4/notas').provas).toHaveLength(12);
    expect(chamar<NotasDaTurma>('GET', 'turmas/5/notas').provas).toHaveLength(6);
    b.turmas.find((t) => t.id === 5)!.avaliacao = null;
    expect(chamar<NotasDaTurma>('GET', 'turmas/5/notas').semAvaliacao).toBe(true);
    expect(falha(() => chamar('GET', 'turmas/5/notas/1'))).toBe('sem_avaliacao');
    expect(falha(() => chamar('GET', 'turmas/1/notas/9'))).toBe('nao_encontrado');
  });

  it('lançar cria a avaliação padrão uma vez só e calcula o total', () => {
    limpar();
    expect(doAluno(lancar(1, [20, 20, 15, 10, 12.5]), 1)).toMatchObject({
      total: 77.5,
      completa: true,
      situacao: 'ATINGIU',
    });
    lancar(7, [18, 20, 15, 10, 10]);
    expect(b.avaliacoes).toHaveLength(5);
    // Só o Workbook tinha nota, a das tarefas de casa: digitar outra fica registrado.
    expect(b.alteracoes.map((a) => [a.alunoId, a.para])).toEqual([
      [1, 10],
      [7, 10],
    ]);
  });

  it('recusa nota acima do máximo, negativa ou com três casas, sem gravar nada', () => {
    limpar();
    for (const ruim of [25.5, -1, 10.123])
      expect(falha(() => lancar(1, [20, ruim]))).toBe('dados_invalidos');
    expect(b.notas).toEqual([]);
    expect(b.avaliacoes).toEqual([]);
  });

  it('se outra pessoa mudou a nota antes, não sobrescreve', () => {
    const velha = {
      avaliacaoId: 1,
      criterio: NOMES[0],
      alunoId: 1,
      anterior: 1,
      valor: 20,
    };
    expect(falha(() => chamar('PUT', 'turmas/1/notas/1', [velha]))).toBe('conflito');
  });

  it('mudar ou apagar nota já lançada fica registrado', () => {
    limpar();
    lancar(1, [20]);
    lancar(1, [21]);
    lancar(1, [null]);
    expect(b.alteracoes.map((a) => [a.de, a.para, a.por])).toEqual([
      [20, 21, 'Daniel Nunes'],
      [21, null, 'Daniel Nunes'],
    ]);
    expect(b.notas).toEqual([]);
  });

  it('escrita abaixo de 16 só libera recuperação da escrita, até passar, e vale a maior', () => {
    limpar();
    const l = doAluno(lancar(1, [15.5, 25, 20, 15, 15]), 1);
    expect(l).toMatchObject({ total: 90.5, situacao: 'RECUPERACAO', abaixo: ['Prova escrita'] });
    expect(l.recuperaveis.map((r) => r.nome)).toEqual(['Prova escrita']);
    const [escrita, oral] = b.avaliacoes.map((a) => a.id);
    expect(falha(() => recuperar(1, oral, 25))).toBe('sem_recuperacao');
    expect(doAluno(recuperar(1, escrita, 10), 1)).toMatchObject({
      total: 90.5,
      situacao: 'RECUPERACAO',
    });
    const fim = doAluno(recuperar(1, escrita, 18), 1);
    expect(fim).toMatchObject({ total: 93, situacao: 'ATINGIU', recuperaveis: [] });
    expect(fim.celulas[0]).toMatchObject({ valor: 15.5, melhor: 18 });
    expect(falha(() => recuperar(1, escrita, 25))).toBe('sem_recuperacao');
    expect(falha(() => lancar(1, [null]))).toBe('nota_com_recuperacao');
  });

  it('total abaixo de 60 libera qualquer critério', () => {
    limpar();
    const l = doAluno(lancar(1, [16, 10, 10, 10, 10]), 1);
    expect(l).toMatchObject({ total: 56, situacao: 'RECUPERACAO', abaixo: [] });
    expect(l.recuperaveis).toHaveLength(5);
    expect(doAluno(recuperar(1, b.avaliacoes[1].id, 14), 1).situacao).toBe('ATINGIU');
  });

  it('no Passages o mínimo da escrita é 20', () => {
    entrar('direcao');
    const l = chamar('GET', 'turmas/4/notas/3');
    const enviar = (valor: number, alunoId: number) =>
      chamar('PUT', 'turmas/4/notas/3', [
        {
          avaliacaoId: chamar('GET', 'turmas/4/notas/3').avaliacoes[0].id,
          criterio: l.avaliacoes[0].criterio,
          alunoId,
          anterior: null,
          valor,
        },
      ]);
    expect(doAluno(enviar(19.99, 5), 5).situacao).toBe('RECUPERACAO');
    expect(doAluno(enviar(20, 11), 11).situacao).toBe('PARCIAL');
  });

  it('recuperação não aceita data futura e a última pode ser desfeita', () => {
    const id = chamar('GET', 'turmas/1/notas/1').avaliacoes[0].id!;
    expect(falha(() => recuperar(7, id, 20, 1, { data: '2027-03-11' }))).toBe('dados_invalidos');
    recuperar(7, id, 20);
    const l = chamar('DELETE', `turmas/1/notas/1/recuperacoes/${id}/7`);
    expect(doAluno(l, 7).situacao).toBe('RECUPERACAO');
    expect(b.alteracoes.map((a) => [a.tentativa, a.de, a.para])).toEqual([
      [1, null, 20],
      [1, 20, null],
    ]);
    expect(falha(() => chamar('DELETE', `turmas/1/notas/1/recuperacoes/${id}/7`))).toBe(
      'nao_encontrado',
    );
  });

  it('dividir um critério em duas avaliações mantém os pontos dele', () => {
    limpar();
    const nova = {
      criterio: 'Workbook',
      nome: 'Workbook 2',
      descricao: '',
      data: HOJE,
      maximo: 10,
      peso: 2,
      padrao: false,
    };
    let l = chamar('POST', 'turmas/1/notas/1/avaliacoes', nova);
    const wb = l.avaliacoes.filter((a) => a.criterio === 'Workbook');
    expect(wb.map((a) => a.nome)).toEqual(['Workbook', 'Workbook 2']);
    const nota = (i: number, valor: number) => ({
      avaliacaoId: wb[i].id,
      criterio: 'Workbook',
      alunoId: 1,
      anterior: null,
      valor,
    });
    l = chamar('PUT', 'turmas/1/notas/1', [nota(0, 15), nota(1, 5)]);
    // (100% × 1 + 50% × 2) ÷ 3 × 15
    expect(doAluno(l, 1).total).toBe(10);
    const url = `turmas/1/notas/1/avaliacoes/${wb[1].id}`;
    expect(falha(() => chamar('DELETE', url))).toBe('avaliacao_com_notas');
    expect(falha(() => chamar('PUT', url, { ...nova, maximo: 4 }))).toBe('maximo_menor_que_nota');
    expect(falha(() => chamar('PUT', url, { ...nova, data: '2027-04-01' }))).toBe(
      'avaliacao_futura',
    );
  });

  it('avaliação marcada para o futuro não recebe nota', () => {
    limpar();
    chamar('POST', 'turmas/1/notas/1/avaliacoes', {
      criterio: 'Prova escrita',
      nome: 'Prova escrita',
      descricao: '',
      data: '2027-03-20',
      maximo: 25,
      peso: 1,
      padrao: true,
    });
    expect(b.avaliacoes).toHaveLength(1);
    expect(falha(() => lancar(1, [20]))).toBe('avaliacao_futura');
  });

  it('na transferência o aluno leva as notas, até receber nota na turma nova', () => {
    entrar('direcao');
    const antes = chamar<NotasDaTurma>('GET', 'turmas/3/notas').alunos.find((a) => a.id === 3)!;
    chamar('POST', 'turmas/3/transferencias', { alunoId: 3, destinoId: 6, autorizar: true });
    expect(b.turmas[5].vinculos).toHaveLength(1);
    const depois = chamar<NotasDaTurma>('GET', 'turmas/6/notas').alunos[0];
    expect(depois).toEqual(antes);
    const l = chamar('GET', 'turmas/6/notas/1');
    expect(l.alunos[0].celulas[0]).toMatchObject({ valor: null, recebido: 19 });
    expect(doAluno(lancar(3, [25], 1, 6), 3).celulas[0].recebido).toBeNull();
  });

  it('painel conta recuperações e só cobra notas das provas já começadas', () => {
    const p = chamar<PainelNotas>('GET', 'notas');
    expect(p.turmas.map((t) => t.id)).toEqual([1, 2, 3]);
    // Segunda prova: faltam dois critérios para cada um dos quatro; o Workbook sai das tarefas.
    expect(p.turmas[0]).toMatchObject({ emRecuperacao: 1, faltando: 8 });
    expect(p.recuperacao).toHaveLength(1);
    expect(p.recuperacao[0]).toMatchObject({ id: 7, unidades: '1-2', abaixo: ['Prova escrita'] });
  });

  it('boletim marca a recuperação, traz a frequência e guarda observações de quem escreveu', () => {
    const url = 'turmas/3/boletins/3';
    const x = chamar<Boletim>('GET', url);
    expect(x.criterios[0].notas[0]).toEqual({
      ate: null,
      valor: 19,
      completa: true,
      recuperacao: true,
    });
    expect(x).toMatchObject({ parcial: true, situacao: 'EM_ANDAMENTO', alteracoes: null });
    expect(x.frequencia.presencas).toBeGreaterThan(0);
    expect(falha(() => chamar('POST', `${url}/observacoes`, { texto: ' ' }))).toBe(
      'dados_invalidos',
    );
    entrar('coordenacao');
    chamar('POST', `${url}/observacoes`, { texto: 'Boa evolução na escrita.' });
    entrar('professor');
    expect(chamar<Boletim>('GET', url).observacoes[0].podeRemover).toBe(false);
    expect(falha(() => chamar('DELETE', `${url}/observacoes/1`))).toBe('sem_permissao');
    entrar('direcao');
    expect(chamar<Boletim>('GET', url).alteracoes).toEqual([]);
    expect(chamar<Boletim>('DELETE', `${url}/observacoes/1`).observacoes).toEqual([]);
  });

  it('professor não alcança turma de outro; secretaria só consulta', () => {
    expect(falha(() => chamar('GET', 'turmas/4/notas'))).toBe('nao_encontrado');
    expect(falha(() => chamar('GET', 'turmas/4/boletins/5'))).toBe('nao_encontrado');
    entrar('secretaria');
    expect(chamar('GET', 'turmas/1/notas/1').podeLancar).toBe(false);
    expect(falha(() => lancar(1, [20]))).toBe('sem_permissao');
    expect(falha(() => chamar('POST', 'turmas/1/boletins/1/observacoes', { texto: 'x' }))).toBe(
      'sem_permissao',
    );
  });

  it('turma encerrada fica só para consulta', () => {
    entrar('direcao');
    encerrar(b, b.turmas[0], 'Teste');
    expect(chamar<NotasDaTurma>('GET', 'turmas/1/notas').alunos).toHaveLength(4);
    expect(falha(() => lancar(1, [20]))).toBe('turma_encerrada');
  });

  it('a ficha do aluno resume o livro; o professor só vê o das turmas dele', () => {
    expect(chamar<Aluno>('GET', 'alunos/7').notas).toMatchObject([
      { chave: '1', fechado: false, situacao: 'EM_RECUPERACAO', parcial: true },
    ]);
    entrar('direcao');
    expect(chamar<Aluno>('GET', 'alunos/5').notas[0].chave).toBe('4');
  });

  it('Espacio Joven: os pontos de cada unidade são os da tabela da escola', () => {
    const linhas = (id: number) =>
      b.livros.find((l) => l.id === id)!.ativo!.porProva!.map((p) => p.map((v) => v.pontos));
    // Copiada da imagem enviada em 30/12/2026: prova, thematic, libro e participação.
    const TABELA: [id: number, linhas: string][] = [
      [9, '58 20 12 10, 67 20 7 6, 55 20 13 12, 40 20 21 19, 54 20 14 12, 47 20 17 16'],
      [14, '62 20 10 8, 55 20 13 12, 53 20 14 13, 55 20 13 12, 55 20 13 12, 51 20 15 14'],
      [15, '49 20 16 15, 71 20 5 4, 52 20 15 13, 44 20 19 17, 41 20 20 19, 51 20 15 14'],
      [16, '43 20 19 18, 43 20 19 18, 49 20 16 15, 43 20 19 18, 44 20 19 17, 65 20 8 7'],
      [17, '45 20 18 17, 46 20 18 16, 51 20 15 14, 56 20 13 11, 55 20 13 12, 50 20 16 14'],
    ];
    for (const [id, tabela] of TABELA) {
      expect(
        linhas(id)
          .map((l) => l.join(' '))
          .join(', '),
      ).toBe(tabela);
      for (const l of linhas(id)) expect(l.reduce((s, v) => s! + v!, 0)).toBe(100);
    }
    entrar('direcao');
    expect(chamar('GET', 'turmas/5/notas/2').divisao).toBeNull();
  });

  describe('Espacio Joven na versão 22, quando o professor dividia', () => {
    const turma = (x: Banco) => x.turmas.find((t) => t.id === 5)!;
    const livro = (x: Banco, id = 9) => x.livros.find((l) => l.id === id)!;
    beforeEach(() => {
      comDivisaoDoProfessor(b);
      b.versao = 22;
    });

    it('recebe os pontos fixos; a unidade que já tem nota fica como o professor dividiu', () => {
      entrar('direcao');
      const partes = (...p: number[]) =>
        ['Thematic Class', 'Libro de ejercicios', 'Participação'].map((criterio, i) => ({
          criterio,
          pontos: p[i],
        }));
      const l = chamar('PUT', 'turmas/5/notas/1/divisao', partes(30, 12, 0));
      chamar('PUT', 'turmas/5/notas/2/divisao', partes(33, 0, 0));
      const id = l.alunos[0].id;
      lancar(id, [50, 25], 1, 5);
      const novo = migrar(b)!;
      expect(livro(novo).ativo!.criterios.some((c) => c.livre)).toBe(false);
      const linhas = turma(novo).avaliacao!.porProva!.map((p) => p.map((v) => v.pontos));
      expect(linhas[0]).toEqual([58, 30, 12, 0]);
      expect(linhas[1]).toEqual([67, 20, 7, 6]);
      expect(turma(novo).avaliacao!.versao).toBe(livro(novo).ativo!.versao);
      const depois = chamar('GET', 'turmas/5/notas/1');
      expect(depois.divisao).toBeNull();
      expect(
        doAluno(depois, id)
          .celulas.slice(0, 2)
          .map((c) => c.valor),
      ).toEqual([50, 25]);
    });

    it('não mexe no que a escola mudou nem em notas já finalizadas', () => {
      livro(b).ativo!.porProva![0][0].pontos = 60;
      turma(b).fechamento.finalizada = { em: '2027-03-01T12:00:00.000Z', por: 'x' };
      const antes = structuredClone([livro(b).ativo, turma(b).avaliacao]);
      const novo = migrar(b)!;
      expect([livro(novo).ativo, turma(novo).avaliacao]).toEqual(antes);
    });
  });

  describe('critério que o professor divide', () => {
    const partes = (...pontos: number[]) =>
      ['Thematic Class', 'Libro de ejercicios', 'Participação'].map((criterio, i) => ({
        criterio,
        pontos: pontos[i],
      }));
    const dividir = (pontos: number[], prova = 1) =>
      chamar('PUT', `turmas/5/notas/${prova}/divisao`, partes(...pontos));
    beforeEach(() => {
      comDivisaoDoProfessor(b);
      entrar('direcao');
    });

    it('os livros trazem o valor de cada prova e o mínimo de 40%', () => {
      const provas = (id: number) =>
        b.livros.find((l) => l.id === id)!.ativo!.porProva!.map((p) => p[0]);
      expect(provas(9).map((p) => p.pontos)).toEqual([58, 67, 55, 40, 54, 47]);
      expect(provas(9).map((p) => p.minimo)).toEqual([23.2, 26.8, 22, 16, 21.6, 18.8]);
      expect(provas(14).map((p) => p.pontos)).toEqual([62, 55, 53, 55, 55, 51]);
      expect(provas(15).map((p) => p.pontos)).toEqual([49, 71, 52, 44, 41, 51]);
      expect(provas(16).map((p) => p.pontos)).toEqual([43, 43, 49, 43, 44, 65]);
      expect(provas(17).map((p) => p.pontos)).toEqual([45, 46, 51, 56, 55, 50]);
      for (const id of [9, 14, 15, 16, 17])
        expect(b.livros.find((l) => l.id === id)!.ativo!.criterios.map((c) => c.nome)).toEqual([
          'Prova escrita',
          'Thematic Class',
          'Libro de ejercicios',
          'Participação',
        ]);
    });

    it('sem a divisão, não recebe nota; e ela precisa fechar 100', () => {
      const l = chamar('GET', 'turmas/5/notas/1');
      expect(l.divisao).toMatchObject({ fixos: 58, pendente: true, podeMudar: true });
      expect(falha(() => chamar('PUT', 'turmas/5/notas/1', []))).toBe('sem_divisao');
      expect(falha(() => dividir([20, 10, 11]))).toBe('dados_invalidos');
      expect(falha(() => dividir([52, -10, 0]))).toBe('dados_invalidos');
      expect(dividir([20, 10, 12]).divisao!.pendente).toBe(false);
      expect(chamar('GET', 'turmas/5/notas/2').divisao!.pendente).toBe(true);
    });

    it('a divisão é da turma: o livro não muda', () => {
      dividir([42, 0, 0]);
      const livro = b.livros.find((l) => l.id === 9)!;
      expect(livro.ativo!.porProva![0][1].pontos).toBeNull();
    });

    it('critério com zero sai da prova e não deixa nota faltando', () => {
      const l = dividir([42, 0, 0]);
      expect(l.avaliacoes.map((a) => [a.nome, a.maximo])).toEqual([
        ['Prova escrita', 58],
        ['Thematic Class', 42],
      ]);
      const id = l.alunos[0].id;
      expect(doAluno(lancar(id, [23.2, 40], 1, 5), id)).toMatchObject({
        total: 63.2,
        situacao: 'ATINGIU',
      });
      expect(doAluno(lancar(id, [23.19, 42], 1, 5), id).situacao).toBe('RECUPERACAO');
      const boletim = chamar<Boletim>('GET', `turmas/5/boletins/${id}`);
      expect(boletim.criterios[2].notas[0]).toMatchObject({ valor: null, ate: null });
    });

    it('não muda depois da primeira nota em um critério dividido', () => {
      const l = dividir([42, 0, 0]);
      const id = l.alunos[0].id;
      lancar(id, [50, null], 1, 5);
      dividir([20, 22, 0]);
      lancar(id, [50, 15], 1, 5);
      expect(falha(() => dividir([42, 0, 0]))).toBe('divisao_com_notas');
    });

    it('quem não lança notas não divide', () => {
      entrar('secretaria');
      expect(falha(() => dividir([42, 0, 0]))).toBe('sem_permissao');
    });

    it('a demonstração antiga recebe os valores sem perder o que foi cadastrado', () => {
      const livro = (id: number) => b.livros.find((l) => l.id === id)!;
      const meu = structuredClone(livro(1).ativo);
      livro(9).ativo = null;
      livro(14).ativo = meu;
      b.turmas.find((t) => t.id === 5)!.avaliacao = null;
      b.turmas[0].nome = 'Nome da escola';
      b.versao = 18;
      const novo = migrar(b)!;
      expect(novo.versao).toBe(VERSAO_BANCO);
      expect(novo.turmas[0].nome).toBe('Nome da escola');
      expect(novo.turmas.find((t) => t.id === 5)!.avaliacao!.porProva![0][0].pontos).toBe(58);
      expect(novo.livros.find((l) => l.id === 14)!.ativo).toEqual(meu);
      expect(migrar({ ...b, versao: 17 })).toBeNull();
    });
  });
});
