import { Aluno } from '../app/features/alunos/modelos';
import { AnoLetivo, DetalheAno, Fechamento } from '../app/features/ano-letivo/modelos';
import { Boletim, Lancamento, NotasDaTurma, PainelNotas } from '../app/features/avaliacoes/modelos';
import { MinhasAulas } from '../app/features/frequencia/modelos';
import { Turma } from '../app/features/turmas/modelos';
import { responder } from './api-simulada';
import { Banco, bancoInicial } from './dados';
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
const avancar = (acao: string, turma = 1) => chamar('POST', `turmas/${turma}/fechamento`, { acao });
const reabrir = (turma = 1, motivo = 'Nota trocada') =>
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
function fechar(turma = 1): Fechamento {
  entrar('professor');
  avancar('FINALIZAR', turma);
  entrar('coordenacao');
  avancar('REVISAR', turma);
  entrar('direcao');
  return avancar('CONFIRMAR', turma);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-03-10T14:10:00'));
  b = bancoInicial();
  entrar('direcao');
});
afterEach(() => vi.useRealTimers());

describe('fechamento do ano', () => {
  it('não anda com nota faltando e diz quais unidades faltam', () => {
    const f = chamar('GET', 'turmas/1/fechamento');
    expect(f.alunos[0].resultado).toBeNull();
    expect(f.alunos[0].faltam).toEqual(['3-4', '5-6', '7-8', '9-10', '11-12', '13-14', '15-16']);
    expect(falha(() => avancar('FINALIZAR'))).toBe('fechamento_pendente');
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
    expect(avancar('CONFIRMAR')).toMatchObject({ etapa: 'CONFIRMADA', acao: null, conferir: [] });
  });

  it('aprovado avança de livro; quem termina em recuperação é reprovado e fica no mesmo', () => {
    completar();
    const f = fechar();
    const r = Object.fromEntries(f.alunos.map((a) => [a.id, a.resultado]));
    expect(r).toMatchObject({ 1: 'APROVADO', 7: 'REPROVADO' });
    expect(livroDo(1)).toMatchObject({ livroId: 2, situacao: 'EM_CURSO' });
    expect(livroDo(7)).toMatchObject({ livroId: 1, situacao: 'EM_CURSO' });
    expect(b.turmas[0].situacao).toBe('ENCERRADA');
    expect(chamar<Boletim>('GET', 'turmas/1/boletins/7').resultado).toBe('REPROVADO');
    expect(aluno(1).notas.find((n) => n.turmaId === 1)!.resultado).toBe('APROVADO');
    expect(aluno(1).movimentos.some((m) => m.tipo === 'APROVADO')).toBe(true);
    // O espanhol da mesma aluna não muda.
    expect(livroDo(1, 'Espanhol')).toMatchObject({ livroId: 9, situacao: 'EM_CURSO' });
    expect(aluno(1).turmas.find((t) => t.id === 5)!.fim).toBeNull();
  });

  it('no último livro, aprovar conclui o idioma, e dá para começar outro livro sem novo teste', () => {
    b.livros.find((l) => l.id === 1)!.proximoId = null;
    completar();
    fechar();
    expect(livroDo(1).situacao).toBe('CONCLUIDO');
    chamar('POST', 'alunos/1/idiomas', { idioma: 'Inglês', livroId: 5, teste: null });
    expect(livroDo(1)).toMatchObject({ livroId: 5, situacao: 'EM_CURSO' });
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

  it('reaberta depois de confirmada: só coordenação e direção mexem, e o livro segue o novo resultado', () => {
    completar();
    fechar();
    reabrir();
    expect(chamar<Boletim>('GET', 'turmas/1/boletins/7').resultado).toBeNull();
    entrar('professor');
    expect(falha(() => chamar('PUT', 'turmas/1/notas/1', []))).toBe('sem_permissao');
    expect(chamar('GET', 'turmas/1/fechamento').acao).toBeNull();

    entrar('coordenacao');
    const l = chamar<Lancamento>('GET', 'turmas/1/notas/1');
    const mudar = (alunoId: number, valor: number) =>
      chamar('PUT', 'turmas/1/notas/1', [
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
    // O aluno 19 já entrou na turma do livro seguinte: o sistema avisa e não o move.
    b.turmas[1].vinculos.push({
      alunoId: 19,
      inicio: '2027-03-10',
      fim: null,
      saida: null,
      desde: 1,
    });
    avancar('FINALIZAR');
    avancar('REVISAR');
    entrar('direcao');
    const f = avancar('CONFIRMAR');
    expect(livroDo(7).livroId).toBe(2);
    expect(livroDo(1).livroId).toBe(1);
    expect(livroDo(19).livroId).toBe(2);
    expect(f.conferir).toEqual([b.alunos.find((a) => a.id === 19)!.nome]);
    expect(b.resultados.filter((r) => r.turmaId === 1)).toHaveLength(f.alunos.length);
  });

  it('turma encerrada à mão fica sem resultado e não entra no fechamento', () => {
    chamar('POST', 'turmas/1/encerrar');
    expect(chamar('GET', 'turmas/1/fechamento')).toMatchObject({ semResultado: true, acao: null });
    expect(falha(() => avancar('FINALIZAR'))).toBe('turma_encerrada');
    expect(livroDo(1).livroId).toBe(1);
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

  it('aluno que fez só o que é obrigatório fecha o ano, e a dispensa não vira zero', () => {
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
      horarios: [{ dia: 5, inicio: '14:00', fim: '15:30' }],
    });
    const regra = (turma: number) => {
      const l = chamar<Lancamento>('GET', `turmas/${turma}/notas/1`);
      return [l.mediaMinima, l.criterios[0].minimo, l.criterios[1].minimo];
    };
    expect(regra(nova.id)).toEqual([70, 12, 12]);
    expect(regra(1)).toEqual([60, 16, null]);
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
    const { avaliacao: _a, ...base } = b.turmas[5];
    expect(falha(() => chamar('POST', 'turmas', { ...base, ano: 2029 }))).toBe('dados_invalidos');
    chamar('POST', 'anos', ano(2029));
    expect(falha(() => chamar('POST', 'turmas', { ...base, ano: 2029 }))).toBe('aceitou');
    expect(chamar<DetalheAno>('GET', 'anos/2027').turmas).toHaveLength(6);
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
