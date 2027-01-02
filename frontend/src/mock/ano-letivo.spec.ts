import { Aluno } from '../app/features/alunos/modelos';
import { AnoLetivo, DetalheAno, Fechamento } from '../app/features/ano-letivo/modelos';
import { Boletim, Lancamento, NotasDaTurma, PainelNotas } from '../app/features/avaliacoes/modelos';
import { Aula, MinhasAulas } from '../app/features/frequencia/modelos';
import { Livro, ultimoDoCurso } from '../app/features/materiais/modelos';
import { Turma, TurmaResumo } from '../app/features/turmas/modelos';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos } from './dados';
import { provasDe } from './regras-turma';

let b: Banco;
const chamar = <T = Fechamento>(metodo: string, url: string, corpo: unknown = null) =>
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
const aluno = (id: number) => chamar<Aluno>('GET', `alunos/${id}`);
const livroDo = (id: number, idioma = 'Inglês') =>
  b.alunos.find((a) => a.id === id)!.percursos.find((p) => p.idioma === idioma)!;
const avancar = (acao: string, turma: number | string = 1, destino: object = {}) =>
  chamar('POST', `turmas/${turma}/fechamento`, { acao, ...destino });
const reabrir = (turma: number | string = 1, motivo = 'Nota trocada') =>
  chamar('POST', `turmas/${turma}/fechamento/reabrir`, { motivo });

/** Completa as notas que faltam, todas acima do mínimo. */
function completar(turmaId = 1): void {
  const t = b.turmas.find((x) => x.id === turmaId)!;
  provasDe(t).forEach((_, i) => {
    const l = chamar<Lancamento>('GET', `turmas/${turmaId}/notas/${i + 1}`);
    chamar(
      'PUT',
      `turmas/${turmaId}/notas/${i + 1}`,
      l.alunos.flatMap((a) =>
        l.avaliacoes.flatMap((x, j) =>
          a.celulas[j].valor === null
            ? [
                {
                  avaliacaoId: x.id,
                  criterio: x.criterio,
                  alunoId: a.id,
                  anterior: null,
                  valor: x.maximo * 0.8,
                },
              ]
            : [],
        ),
      ),
    );
  });
}
/** Professor, coordenação e direção, cada um na sua etapa. */
function fechar(turma: number | string = 1, destino: object = {}): Fechamento {
  entrar('professor');
  avancar('FINALIZAR', turma);
  entrar('coordenacao');
  avancar('REVISAR', turma);
  entrar('direcao');
  return avancar('CONFIRMAR', turma, destino);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-03-10T14:10:00'));
  b = bancoDeExemplos();
  // Os testes avançam meses: a troca periódica de senha tem os próprios testes.
  b.configuracao.seguranca.senhaValidade = 0;
  entrar('direcao');
});
afterEach(() => vi.useRealTimers());

describe('fechamento do livro', () => {
  it('não anda com nota faltando e diz quais unidades faltam', () => {
    const f = chamar('GET', 'turmas/1/fechamento');
    expect(f.alunos[0].resultado).toBeNull();
    expect(f.alunos[0].faltam).toEqual(['3-4', '5-6', '7-8', '9-10', '11-12', '13-14', '15-16']);
    expect(falha(() => avancar('FINALIZAR'))).toBe('fechamento_pendente');
    b.turmas.find((t) => t.id === 5)!.avaliacao = null;
    expect(falha(() => avancar('FINALIZAR', 5))).toBe('sem_avaliacao');
    expect(falha(() => avancar('FINALIZAR', 6))).toBe('fechamento_sem_alunos');
  });

  it('segue professor, coordenação e direção, sem pular etapa nem cargo', () => {
    completar();
    expect(falha(() => avancar('CONFIRMAR'))).toBe('conflito');
    entrar('secretaria');
    expect(falha(() => avancar('FINALIZAR'))).toBe('sem_permissao');
    entrar('professor');
    expect(avancar('FINALIZAR')).toMatchObject({ etapa: 'FINALIZADA', acao: null });
    expect(falha(() => avancar('REVISAR'))).toBe('sem_permissao');
    entrar('coordenacao');
    expect(avancar('REVISAR').etapa).toBe('REVISADA');
    expect(falha(() => avancar('CONFIRMAR'))).toBe('sem_permissao');
    entrar('direcao');
    expect(avancar('CONFIRMAR')).toMatchObject({ etapa: 'ABERTA', livro: 'Interchange 1' });
    expect(chamar('GET', 'turmas/1-1/fechamento')).toMatchObject({
      etapa: 'CONFIRMADA',
      acao: null,
      conferir: [],
      passado: true,
    });
  });

  it('a turma continua a mesma e muda de livro com quem passou; o reprovado sai e fica no mesmo', () => {
    completar();
    const antes = structuredClone(b.turmas[0]);
    fechar();
    const r = Object.fromEntries(
      chamar('GET', 'turmas/1-1/fechamento').alunos.map((a) => [a.id, a.resultado]),
    );
    expect(r).toMatchObject({ 1: 'APROVADO', 7: 'REPROVADO' });
    const { id, codigo, nome, emoji, professorId, horarios } = antes;
    expect(b.turmas[0]).toMatchObject({
      ...{ id, codigo, nome, emoji, professorId, horarios },
      situacao: 'ATIVA',
      livroId: 2,
      ciclo: 2,
    });
    const t = chamar<Turma>('GET', 'turmas/1');
    expect(t.livros.map((l) => [l.chave, l.livro, l.atual])).toEqual([
      ['1-1', 'Interchange Intro', false],
      ['1', 'Interchange 1', true],
    ]);
    expect(t.alunos.find((a) => a.id === 7)!.saida).toBe('REPROVACAO');
    expect(t.alunos.find((a) => a.id === 1)!.fim).toBeNull();
    expect(livroDo(1)).toMatchObject({ livroId: 2, situacao: 'EM_CURSO' });
    expect(livroDo(7)).toMatchObject({ livroId: 1, situacao: 'EM_CURSO' });
    expect(aluno(1).movimentos.some((m) => m.tipo === 'APROVADO')).toBe(true);
    // O espanhol da mesma aluna não muda.
    expect(livroDo(1, 'Espanhol')).toMatchObject({ livroId: 9, situacao: 'EM_CURSO' });
    expect(aluno(1).turmas.find((x) => x.id === 5)!.fim).toBeNull();
  });

  it('o livro novo começa sem notas, e o anterior guarda notas, boletim e frequência', () => {
    completar();
    const url = 'turmas/1/boletins';
    const { criterios, frequencia, livro } = chamar<Boletim>('GET', `${url}/1`);
    expect(frequencia.presencas).toBeGreaterThan(0);
    fechar();
    const novo = chamar<Boletim>('GET', `${url}/1`);
    expect(novo).toMatchObject({
      livro: 'Interchange 1',
      resultado: null,
      frequencia: { presencas: 0 },
    });
    expect(novo.resultados.every((x) => x.situacao === 'SEM_NOTAS')).toBe(true);
    expect(chamar<Boletim>('GET', 'turmas/1-1/boletins/1')).toMatchObject({
      ...{ criterios, frequencia, livro },
      resultado: 'APROVADO',
      ano: 2027,
    });
    expect(chamar<Boletim>('GET', 'turmas/1-1/boletins/7').resultado).toBe('REPROVADO');
    expect(falha(() => chamar('GET', `${url}/7`))).toBe('nao_encontrado');
    expect(falha(() => chamar('PUT', 'turmas/1-1/notas/1', []))).toBe('turma_encerrada');
    expect(aluno(1).notas.filter((n) => n.turma === 'Colômbia')).toMatchObject([
      { chave: '1-1', livro: 'Interchange Intro', resultado: 'APROVADO', fechado: true },
      { chave: '1', livro: 'Interchange 1', resultado: null, fechado: false },
    ]);
  });

  it('sem terminar o livro, a turma continua nele no ano seguinte', () => {
    vi.setSystemTime(new Date('2028-02-09T14:10:00'));
    entrar('professor');
    expect(chamar<MinhasAulas>('GET', 'aulas/minhas').proxima).toMatchObject({ turmaId: 1 });
    const notas = chamar<NotasDaTurma>('GET', 'turmas/1/notas');
    expect(notas).toMatchObject({ livro: 'Interchange Intro', podeLancar: true });
    expect(notas.alunos[0].provas[0].total).not.toBeNull();
    completar();
    fechar();
    expect(b.turmas[0]).toMatchObject({ livroId: 2, situacao: 'ATIVA' });
    // O resultado entra no ano em que o livro terminou, com as aulas dos dois anos.
    const r = b.resultados.find((x) => x.turmaId === 1)!;
    expect(r).toMatchObject({ ano: 2028 });
    expect(r.presencas).toBeGreaterThan(0);
    const doAno = (n: number) => chamar<DetalheAno>('GET', `anos/${n}`).turmas.map((t) => t.chave);
    expect(doAno(2028)).toContain('1-1');
    expect(doAno(2027)).toEqual([]);
  });

  it('se ninguém passa, a turma continua junta e recomeça o livro', () => {
    completar();
    const l = chamar<Lancamento>('GET', 'turmas/1/notas/1');
    chamar(
      'PUT',
      'turmas/1/notas/1',
      l.alunos
        .filter((a) => a.celulas[0].valor! > 5)
        .map((a) => ({
          avaliacaoId: l.avaliacoes[0].id,
          criterio: 'Prova escrita',
          alunoId: a.id,
          anterior: a.celulas[0].valor,
          valor: 5,
        })),
    );
    fechar();
    expect(b.turmas[0]).toMatchObject({ livroId: 1, ciclo: 2, situacao: 'ATIVA' });
    const { alunos } = chamar<NotasDaTurma>('GET', 'turmas/1/notas');
    expect(alunos).toHaveLength(4);
    expect(alunos.every((a) => a.media === null)).toBe(true);
  });

  it('a turma só encerra quando termina o último livro, e o aluno pode começar outro', () => {
    b.livros.find((l) => l.id === 1)!.proximoId = null;
    completar();
    expect(fechar()).toMatchObject({ etapa: 'CONFIRMADA' });
    expect(b.turmas[0].situacao).toBe('ENCERRADA');
    expect(livroDo(1).situacao).toBe('CONCLUIDO');
    chamar('POST', 'alunos/1/idiomas', { idioma: 'Inglês', livroId: 5, teste: null });
    expect(livroDo(1)).toMatchObject({ livroId: 5, situacao: 'EM_CURSO' });
  });

  const formatura = () => chamar<TurmaResumo[]>('GET', 'turmas').find((t) => t.id === 1)!.formatura;

  it('a turma é formanda no último livro e formada quando ele fecha com aprovados', () => {
    entrar('direcao');
    expect(formatura()).toBeNull();
    b.livros.find((l) => l.id === 1)!.proximoId = null;
    expect(formatura()).toBe('FORMANDA');
    completar();
    fechar();
    expect(formatura()).toBe('FORMADA');
    // Reaberto, o resultado deixa de valer até a nova confirmação.
    reabrir();
    expect(formatura()).toBeNull();
  });

  it('a turma que encerrou em um livro com seguinte não se formou', () => {
    entrar('direcao');
    const islandia = chamar<TurmaResumo[]>('GET', 'turmas').find((t) => t.nome === 'Islândia');
    expect(islandia).toMatchObject({ situacao: 'ENCERRADA', formatura: null });
  });

  it('encerrada sem resultado não se formou', () => {
    entrar('direcao');
    b.turmas[0].livroId = 6;
    b.turmas[0].situacao = 'ENCERRADA';
    expect(formatura()).toBeNull();
  });

  it('só o último livro de curso não infantil forma alguém, e livro a definir não conta', () => {
    entrar('direcao');
    const ultimos = chamar<Livro[]>('GET', 'livros').filter(ultimoDoCurso);
    expect(ultimos.map((l) => l.nome)).toEqual(['Passages 2', 'Espacio Joven B1.2']);
    expect(ultimoDoCurso({ nome: 'Livro a definir', proximoId: null, publico: 'GERAL' })).toBe(
      false,
    );
  });

  /** A turma 1 termina o Guess What III, o último da coleção. */
  function noGuessWhat(): void {
    b.turmas[0].livroId = 11;
    for (const v of b.turmas[0].vinculos) livroDo(v.alunoId).livroId = 11;
    completar();
  }

  it('só o último livro das coleções infantis pergunta o que acontece com a turma', () => {
    completar();
    entrar('professor');
    avancar('FINALIZAR');
    entrar('coordenacao');
    avancar('REVISAR');
    entrar('direcao');
    const perguntam = b.livros.filter((l) => {
      b.turmas[0].livroId = l.id;
      return chamar('GET', 'turmas/1/fechamento').destinos;
    });
    expect(perguntam.map((l) => l.nome)).toEqual([
      'Guess What III',
      'Global Changer II',
      'Pippa and Pop III',
    ]);
  });

  it('no último infantil, a direção também pode encerrar o curso', () => {
    noGuessWhat();
    expect(falha(() => fechar())).toBe('fechamento_sem_destino');
    expect(b.turmas[0].situacao).toBe('ATIVA');
    expect(avancar('CONFIRMAR', 1, { encerrar: true })).toMatchObject({ etapa: 'CONFIRMADA' });
    expect(b.turmas[0].situacao).toBe('ENCERRADA');
    expect(livroDo(1).situacao).toBe('CONCLUIDO');
  });

  it('do Guess What III, a direção pode levar a turma para o Interchange', () => {
    noGuessWhat();
    entrar('professor');
    expect(avancar('FINALIZAR').destinos).toBeNull();
    entrar('coordenacao');
    expect(avancar('REVISAR').destinos).toBeNull();
    entrar('direcao');
    const ids = chamar('GET', 'turmas/1/fechamento').destinos!.map((l) => l.id);
    expect(ids).toContain(1);
    // Nem o próprio livro, nem o de outro idioma.
    expect(ids).not.toContain(11);
    expect(ids).not.toContain(9);
    for (const livroId of [11, 9, 999])
      expect(falha(() => avancar('CONFIRMAR', 1, { livroId }))).toBe('dados_invalidos');
    expect(falha(() => avancar('CONFIRMAR', 1, { livroId: 1, encerrar: true }))).toBe(
      'dados_invalidos',
    );
    expect(avancar('CONFIRMAR', 1, { livroId: 1 })).toMatchObject({ livro: 'Interchange Intro' });
    expect(b.turmas[0]).toMatchObject({ livroId: 1, ciclo: 2, situacao: 'ATIVA' });
    expect(livroDo(1)).toMatchObject({ livroId: 1, situacao: 'EM_CURSO' });
    expect(livroDo(7)).toMatchObject({ livroId: 11, situacao: 'EM_CURSO' });
    expect(chamar('GET', 'turmas/1-1/fechamento').proximo).toBe('Interchange Intro');
    // Reaberto e confirmado de novo, vale a escolha já feita.
    reabrir('1-1');
    avancar('FINALIZAR', '1-1');
    avancar('REVISAR', '1-1');
    expect(avancar('CONFIRMAR', '1-1')).toMatchObject({ destinos: null, conferir: [] });
    expect(livroDo(1)).toMatchObject({ livroId: 1, situacao: 'EM_CURSO' });
  });

  it('com próximo livro na sequência, não aceita escolher outro', () => {
    completar();
    expect(falha(() => fechar(1, { livroId: 5 }))).toBe('conflito');
    expect(chamar('GET', 'turmas/1/fechamento').destinos).toBeNull();
  });

  it('finalizada, a nota trava; a coordenação reabre com motivo e o professor volta a lançar', () => {
    completar();
    entrar('professor');
    avancar('FINALIZAR');
    expect(falha(() => chamar('PUT', 'turmas/1/notas/1', []))).toBe('turma_finalizada');
    expect(chamar<NotasDaTurma>('GET', 'turmas/1/notas').podeLancar).toBe(false);
    expect(falha(() => reabrir())).toBe('sem_permissao');
    entrar('coordenacao');
    expect(falha(() => reabrir(1, ' '))).toBe('dados_invalidos');
    expect(reabrir()).toMatchObject({ etapa: 'ABERTA', reaberta: false });
    entrar('professor');
    expect(falha(() => chamar('PUT', 'turmas/1/notas/1', []))).toBe('aceitou');
  });

  it('livro anterior reaberto: só coordenação e direção mexem, e a turma não sai do livro atual', () => {
    completar();
    fechar();
    // O aluno 19 já tem nota no livro novo: o sistema avisa e não o move.
    const novo = chamar<Lancamento>('GET', 'turmas/1/notas/1');
    chamar('PUT', 'turmas/1/notas/1', [
      {
        avaliacaoId: null,
        criterio: novo.avaliacoes[0].criterio,
        alunoId: 19,
        anterior: null,
        valor: 20,
      },
    ]);
    reabrir('1-1');
    expect(chamar<Boletim>('GET', 'turmas/1-1/boletins/7').resultado).toBeNull();
    entrar('professor');
    expect(falha(() => chamar('PUT', 'turmas/1-1/notas/1', []))).toBe('sem_permissao');
    expect(chamar('GET', 'turmas/1-1/fechamento').acao).toBeNull();

    entrar('coordenacao');
    const l = chamar<Lancamento>('GET', 'turmas/1-1/notas/1');
    const mudar = (alunoId: number, valor: number) =>
      chamar('PUT', 'turmas/1-1/notas/1', [
        {
          avaliacaoId: l.avaliacoes[0].id,
          criterio: 'Prova escrita',
          alunoId,
          anterior: l.alunos.find((a) => a.id === alunoId)!.celulas[0].valor,
          valor,
        },
      ]);
    mudar(7, 20);
    mudar(1, 5);
    mudar(19, 5);
    avancar('FINALIZAR', '1-1');
    avancar('REVISAR', '1-1');
    entrar('direcao');
    const f = avancar('CONFIRMAR', '1-1');
    expect(livroDo(7).livroId).toBe(2);
    // Reprovado depois, sem notas no livro novo: volta ao anterior e sai da turma.
    expect(livroDo(1).livroId).toBe(1);
    expect(b.turmas[0].vinculos.find((v) => v.alunoId === 1)!.fim).not.toBeNull();
    expect(livroDo(19).livroId).toBe(2);
    expect(f.conferir).toEqual([b.alunos.find((a) => a.id === 19)!.nome]);
    expect(b.resultados.filter((r) => r.turmaId === 1)).toHaveLength(f.alunos.length);
    expect(b.turmas[0]).toMatchObject({ livroId: 2, ciclo: 2, situacao: 'ATIVA' });
  });

  it('chamada de um dia do livro anterior continua contando para ele', () => {
    completar();
    fechar();
    vi.setSystemTime(new Date('2027-03-17T14:10:00'));
    entrar('professor');
    const url = 'turmas/1/aulas/2027-03-10';
    const alunos = chamar<Aula>('GET', url).alunos;
    chamar('POST', url, {
      presencas: alunos.map((a) => ({ alunoId: a.id, situacao: 'PRESENTE', justificativa: '' })),
      conteudo: 'Revisão',
      atividades: '',
      observacao: '',
      tarefa: '',
    });
    expect(chamar<Aula>('GET', url).livro).toBe('Interchange Intro');
    expect(b.aulas.at(-1)!.ciclo).toBe(1);
    expect(chamar<Aula>('GET', 'turmas/1/aulas/2027-03-17').livro).toBe('Interchange 1');
  });
});

describe('unidades anteriores à entrada do aluno', () => {
  const incluir = () => {
    b.alunos.find((a) => a.id === 21)!.percursos = [
      { idioma: 'Inglês', livroId: 1, situacao: 'EM_CURSO' },
    ];
    return chamar<Turma>('POST', 'turmas/1/alunos', { alunoId: 21 });
  };
  const naGrade = () =>
    chamar<NotasDaTurma>('GET', 'turmas/1/notas').alunos.find((a) => a.id === 21)!;

  it('são opcionais para quem entra com o livro em andamento', () => {
    const antes = chamar<PainelNotas>('GET', 'notas').turmas[0].faltando;
    expect(incluir().alunos.find((a) => a.id === 21)!.desde).toBe(2);
    expect(
      naGrade()
        .provas.map((p) => p.situacao)
        .slice(0, 3),
    ).toEqual(['DISPENSADA', 'SEM_NOTAS', 'SEM_NOTAS']);
    // Só a prova 3-4 passa a faltar para ele, não a 1-2.
    expect(chamar<PainelNotas>('GET', 'notas').turmas[0].faltando).toBe(antes + 5);
    const f = chamar('GET', 'turmas/1/fechamento').alunos.find((a) => a.id === 21)!;
    expect(f.faltam[0]).toBe('3-4');
  });

  it('se receberem nota, contam na média e podem pôr em recuperação', () => {
    incluir();
    const l = chamar<Lancamento>('GET', 'turmas/1/notas/1');
    chamar('PUT', 'turmas/1/notas/1', [
      {
        avaliacaoId: l.avaliacoes[0].id,
        criterio: 'Prova escrita',
        alunoId: 21,
        anterior: null,
        valor: 10,
      },
    ]);
    expect(naGrade()).toMatchObject({ situacao: 'EM_RECUPERACAO' });
  });

  it('a secretaria muda a unidade inicial, dentro das provas do livro', () => {
    incluir();
    entrar('secretaria');
    const mudar = (desde: number) => chamar<Turma>('PUT', 'turmas/1/alunos/21', { desde });
    expect(mudar(5).alunos.find((a) => a.id === 21)!.desde).toBe(5);
    expect([0, 9, 1.5].map((n) => falha(() => mudar(n)))).toEqual(Array(3).fill('dados_invalidos'));
    entrar('professor');
    expect(falha(() => mudar(1))).toBe('sem_permissao');
  });

  it('aluno que fez só o que é obrigatório fecha o livro, e a dispensa não vira zero', () => {
    incluir();
    chamar('PUT', 'turmas/1/alunos/21', { desde: 8 });
    completarSo21();
    const a = chamar('GET', 'turmas/1/fechamento').alunos.find((x) => x.id === 21)!;
    expect(a).toMatchObject({ media: 80, resultado: 'APROVADO', faltam: [] });
  });
  function completarSo21(): void {
    const l = chamar<Lancamento>('GET', 'turmas/1/notas/8');
    chamar(
      'PUT',
      'turmas/1/notas/8',
      l.avaliacoes.map((x) => ({
        avaliacaoId: x.id,
        criterio: x.criterio,
        alunoId: 21,
        anterior: null,
        valor: x.maximo * 0.8,
      })),
    );
  }
});

describe('mínimos configurados pela administração', () => {
  it('novo mínimo e nova média valem para a turma criada depois, não para a que já começou', () => {
    const livro = structuredClone(b.livros[0]);
    const { ativo, rascunho: _r, id, ...dados } = livro;
    entrar('secretaria');
    chamar('PUT', `livros/${id}`, {
      ...dados,
      ativar: true,
      avaliacao: {
        ...ativo!,
        mediaMinima: 70,
        criterios: ativo!.criterios.map((c, i) => ({ ...c, minimo: i < 2 ? 12 : null })),
      },
    });
    const { avaliacao: _a, ...base } = b.turmas[0];
    const nova = chamar<Turma>('POST', 'turmas', {
      ...base,
      nome: 'Intro Sábado',
      emoji: '',
      horarios: [{ dia: 5, inicio: '14:00', fim: '15:30' }],
    });
    const regra = (turma: number) => {
      const l = chamar<Lancamento>('GET', `turmas/${turma}/notas/1`);
      return [l.mediaMinima, l.criterios[0].minimo, l.criterios[1].minimo];
    };
    expect(regra(nova.id)).toEqual([70, 12, 12]);
    expect(regra(1)).toEqual([60, 16, null]);
  });

  describe('cada prova com os próprios valores', () => {
    const v = (pontos: number | null, minimo: number | null = null) => ({ pontos, minimo });
    const gravar = (porProva: ReturnType<typeof v>[][], ativar = true) => {
      const {
        id,
        ativo: _a,
        rascunho: _r,
        ...dados
      } = structuredClone(b.livros.find((l) => l.id === 9)!);
      return chamar('PUT', `livros/${id}`, {
        ...dados,
        ativar,
        avaliacao: {
          unidades: 2,
          unidadesPorProva: 1,
          mediaMinima: 60,
          criterios: ['Prova escrita', 'Prova oral'].map((nome) => ({ nome, ...v(0) })),
          porProva,
        },
      });
    };
    beforeEach(() => entrar('secretaria'));

    it('cada uma precisa somar 100, com o mínimo dentro dos pontos', () => {
      const recusa = (p: ReturnType<typeof v>[][], ativar = true) => falha(() => gravar(p, ativar));
      expect(
        recusa([
          [v(30), v(70)],
          [v(45), v(50)],
        ]),
      ).toBe('total_diferente_100');
      expect(recusa([[v(30), v(70)]])).toBe('dados_invalidos');
      expect(
        recusa([
          [v(30, 31), v(70)],
          [v(45), v(55)],
        ]),
      ).toBe('dados_invalidos');
      expect(
        recusa([
          [v(null), v(100)],
          [v(45), v(55)],
        ]),
      ).toBe('dados_invalidos');
      // Rascunho pode ficar pela metade.
      expect(
        recusa(
          [
            [v(null), v(70)],
            [v(null), v(null)],
          ],
          false,
        ),
      ).toBe('aceitou');
      expect(
        recusa([
          [v(30, 18), v(70)],
          [v(45, 27), v(55)],
        ]),
      ).toBe('aceitou');
    });

    it('lançamento, recuperação e boletim usam os valores daquela prova', () => {
      gravar([
        [v(30, 18), v(70)],
        [v(45, 27), v(55)],
      ]);
      const { avaliacao: _a, ...base } = b.turmas[0];
      const { id } = chamar<Turma>('POST', 'turmas', {
        ...base,
        nome: 'Espanhol Sábado',
        emoji: '',
        idioma: 'Espanhol',
        livroId: 9,
        professorId: b.equipe.find((c) => c.idiomas?.includes('Espanhol'))!.id,
        horarios: [{ dia: 5, inicio: '14:00', fim: '15:30' }],
      });
      const turma = b.turmas.find((t) => t.id === id)!;
      turma.vinculos = [{ ...b.turmas[0].vinculos[0], alunoId: 1, fim: null }];
      const lancar = (prova: number, valores: number[]) => {
        const url = `turmas/${id}/notas/${prova}`;
        const { avaliacoes } = chamar<Lancamento>('GET', url);
        return chamar<Lancamento>(
          'PUT',
          url,
          valores.map((valor, i) => ({
            avaliacaoId: avaliacoes[i].id,
            criterio: avaliacoes[i].criterio,
            alunoId: 1,
            anterior: null,
            valor,
          })),
        );
      };
      entrar('direcao');
      // A mesma nota passa na unidade 1 e fica abaixo do mínimo na 2.
      const um = lancar(1, [20, 60]);
      const dois = lancar(2, [20, 50]);
      expect(um.avaliacoes.map((a) => a.maximo)).toEqual([30, 70]);
      expect(dois.avaliacoes.map((a) => a.maximo)).toEqual([45, 55]);
      expect(um.alunos[0]).toMatchObject({ total: 80, situacao: 'ATINGIU' });
      expect(dois.alunos[0]).toMatchObject({
        total: 70,
        situacao: 'RECUPERACAO',
        abaixo: ['Prova escrita'],
      });
      expect(falha(() => lancar(2, [46, 50]))).not.toBe('aceitou');
      const [escrita] = chamar<Boletim>('GET', `turmas/${id}/boletins/1`).criterios;
      expect(escrita.pontos).toBeNull();
      expect(escrita.notas.map((n) => [n.ate, n.valor])).toEqual([
        [30, 20],
        [45, 20],
      ]);
    });
  });
});

describe('anos letivos', () => {
  const ano = (a: number, inicio = `${a}-02-01`, fim = `${a}-12-10`): AnoLetivo => ({
    ano: a,
    inicio,
    fim,
  });

  it('só a direção cadastra, com datas do próprio ano e sem repetir', () => {
    expect(chamar<AnoLetivo>('POST', 'anos', ano(2029))).toEqual(ano(2029));
    expect(falha(() => chamar('POST', 'anos', ano(2029)))).toBe('ano_repetido');
    expect(falha(() => chamar('POST', 'anos', ano(2030, '2029-12-01')))).toBe('dados_invalidos');
    expect(falha(() => chamar('PUT', 'anos/2029', ano(2029, '2029-12-20')))).toBe(
      'dados_invalidos',
    );
    entrar('coordenacao');
    expect(falha(() => chamar('POST', 'anos', ano(2031)))).toBe('sem_permissao');
  });

  it('turma só em ano cadastrado; o professor vê só as próprias', () => {
    const { avaliacao: _a, ...outra } = b.turmas[5];
    const base = { ...outra, emoji: '' };
    expect(falha(() => chamar('POST', 'turmas', { ...base, nome: 'Nova', ano: 2029 }))).toBe(
      'dados_invalidos',
    );
    chamar('POST', 'anos', ano(2029));
    expect(
      falha(() =>
        chamar('POST', 'turmas', {
          ...base,
          nome: 'Nova',
          ano: 2029,
          autorizar: true,
        }),
      ),
    ).toBe('aceitou');
    expect(chamar<DetalheAno>('GET', 'anos/2027').turmas).toHaveLength(7);
    entrar('professor');
    expect(chamar<DetalheAno>('GET', 'anos/2027').turmas).toHaveLength(3);
  });

  it('fora das datas do ano não se espera aula nem se aceita chamada', () => {
    chamar('PUT', 'anos/2027', ano(2027, '2027-04-01'));
    entrar('professor');
    const minhas = chamar<MinhasAulas>('GET', 'aulas/minhas');
    expect(minhas).toMatchObject({ proxima: null, semRegistro: [] });
    expect(falha(() => chamar('GET', 'turmas/1/aulas/2027-02-28'))).not.toBe('aceitou');
  });
});
