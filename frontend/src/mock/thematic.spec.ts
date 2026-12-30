import { beforeEach, describe, expect, it } from 'vitest';
import type { Boletim, Lancamento } from '../app/features/avaliacoes/modelos';
import type { Evento } from '../app/features/calendario/modelos';
import type {
  DiaThematic,
  FolhaThematic,
  PainelThematic,
  ThematicsDaTurma,
} from '../app/features/thematic/modelos';
import { hojeIso, somarDias } from '../app/shared/formatos';
import { lerBanco, responder } from './api-simulada';
import { diaSemAula } from './calendario';
import { Banco, bancoDaEscola, bancoDeExemplos, bancoInicial, MARCADOR } from './dados';
import { thematicsDeTeste } from './turmas-de-teste';

let b: Banco;
const hoje = hojeIso();
const entrar = (conta: string) =>
  responder(b, 'POST', '/api/sessao', { email: `${conta}@demo.example`, senha: 'demo-cca-2027' });
const pedir = <T>(metodo: string, url: string, corpo: unknown = null) =>
  responder(b, metodo, `/api${url}`, corpo) as T;
const codigo = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as { codigo: string }).codigo;
  }
  return 'passou';
};
const turma = (nome: string) => b.turmas.find((t) => t.nome === nome)!;
const marcar = (turmaIds: number[], data: string, provas: string[] = [], tema = 'Heroes') => {
  pedir('POST', '/thematic', {
    ...{ tema, provas },
    itens: turmaIds.map((turmaId) => ({ turmaId, data })),
  });
  return b.thematics.at(-1)!;
};
/** O enésimo dia com aula a partir de hoje, sem contar hoje: um feriado amanhã não quebra o teste. */
const diaAberto = (n: number) => {
  const passo = Math.sign(n);
  let data = hoje;
  for (let faltam = Math.abs(n); faltam;) {
    data = somarDias(data, passo);
    if (!b.turmas.some((t) => diaSemAula(b, t, data))) faltam--;
  }
  return data;
};
const diaLivre = (volta = 2) => diaAberto(-volta);
const total = (t: number, aluno: number, prova: number) =>
  pedir<Boletim>('GET', `/turmas/${t}/boletins/${aluno}`).criterios.find(
    (c) => c.nome === 'Thematic Class',
  )!.notas[prova].valor;

beforeEach(() => {
  localStorage.clear();
  b = bancoInicial();
  b.eventos = [];
  b.thematics = [];
  for (const a of b.avaliacoes) delete a.thematicId;
  entrar('direcao');
});

describe('Thematic Class', () => {
  it('a soma dos quatro critérios vai para todas as unidades escolhidas', () => {
    const t = turma('Teste Interchange 1');
    const [aluno, outro] = t.vinculos.map((v) => v.alunoId);
    const x = marcar([t.id], diaLivre(), ['7-8', '9-10']);
    const antes = pedir<FolhaThematic>('GET', `/thematic/${x.id}`);
    expect(antes.pontos).toBe(20);
    const f = pedir<FolhaThematic>('PUT', `/thematic/${x.id}/notas`, [
      { alunoId: aluno, anterior: null, valores: [5, 4.5, 4, 3.25] },
    ]);
    expect(f.thematic).toMatchObject({ comNota: 1, alunos: 5 });
    expect([3, 4].map((p) => total(t.id, aluno, p))).toEqual([16.75, 16.75]);
    expect(total(t.id, aluno, 5)).toBeNull();
    expect(total(t.id, outro, 3)).toBeNull();
    // Corrigir muda o boletim e fica no histórico.
    pedir('PUT', `/thematic/${x.id}/notas`, [
      { alunoId: aluno, anterior: [5, 4.5, 4, 3.25], valores: [5, 5, 5, 5] },
    ]);
    expect(total(t.id, aluno, 4)).toBe(20);
    expect(b.alteracoes.filter((a) => a.alunoId === aluno && a.para === 20)).toHaveLength(2);
  });

  it('cada critério vale um quarto do que o livro dá', () => {
    for (const [nome, prova, pontos] of [
      ['Teste Passages 1', '6', 10],
      ['Teste Guess What II', '6', 30],
      ['Teste Espacio Joven B1.1', '6', 20],
    ] as const) {
      const t = turma(nome);
      const x = marcar([t.id], diaLivre(), [prova]);
      const [aluno] = t.vinculos.map((v) => v.alunoId);
      const notas = (v: number) => () =>
        pedir('PUT', `/thematic/${x.id}/notas`, [
          { alunoId: aluno, anterior: null, valores: [v, v, v, v] },
        ]);
      expect(codigo(notas(pontos / 4 + 0.01)), nome).toBe('dados_invalidos');
      expect(codigo(notas(pontos / 4)), nome).toBe('passou');
      expect(total(t.id, aluno, 5), nome).toBe(pontos);
    }
  });

  it('exige os quatro critérios, a unidade e o dia', () => {
    const t = turma('Teste Interchange 1');
    const [aluno] = t.vinculos.map((v) => v.alunoId);
    const lancar = (id: number, valores: unknown) =>
      codigo(() =>
        pedir('PUT', `/thematic/${id}/notas`, [{ alunoId: aluno, anterior: null, valores }]),
      );
    expect(lancar(marcar([t.id], diaLivre()).id, [1, 1, 1, 1])).toBe('thematic_sem_unidade');
    const x = marcar([t.id], diaLivre(3), ['7-8']);
    expect(lancar(x.id, [1, 1, 1])).toBe('dados_invalidos');
    expect(lancar(x.id, [1, 1, 1, null])).toBe('dados_invalidos');
    x.data = diaAberto(1);
    expect(lancar(x.id, [1, 1, 1, 1])).toBe('avaliacao_futura');
    expect(b.avaliacoes.some((a) => a.thematicId)).toBe(false);
  });

  it('duas na mesma unidade, ou uma nota digitada antes: vale a média, e a tela avisa', () => {
    const t = turma('Teste Interchange 1');
    const [aluno] = t.vinculos.map((v) => v.alunoId);
    const antes = total(t.id, aluno, 0)!;
    const x = marcar([t.id], diaLivre(), ['1-2']);
    const { unidades } = pedir<FolhaThematic>('GET', `/thematic/${x.id}`);
    expect(unidades.filter((y) => y.jaTemNota).map((y) => y.prova)).toEqual(['1-2', '3-4']);
    pedir('PUT', `/thematic/${x.id}/notas`, [
      { alunoId: aluno, anterior: null, valores: [2, 2, 2, 2] },
    ]);
    expect(total(t.id, aluno, 0)).toBeCloseTo((antes + 8) / 2);
  });

  it('a nota só muda na Thematic Class, não na tela de notas', () => {
    const t = turma('Teste Interchange 1');
    const [aluno] = t.vinculos.map((v) => v.alunoId);
    const x = marcar([t.id], diaLivre(), ['7-8']);
    pedir('PUT', `/thematic/${x.id}/notas`, [
      { alunoId: aluno, anterior: null, valores: [2, 2, 2, 2] },
    ]);
    const a = pedir<Lancamento>('GET', `/turmas/${t.id}/notas/4`).avaliacoes.find(
      (y) => y.thematicId === x.id,
    )!;
    expect(a).toMatchObject({ nome: 'Thematic Class: Heroes', maximo: 20, data: x.data });
    const nota = { avaliacaoId: a.id, criterio: a.criterio, alunoId: aluno, anterior: 8, valor: 9 };
    expect(codigo(() => pedir('PUT', `/turmas/${t.id}/notas/4`, [nota]))).toBe('nota_da_thematic');
    for (const m of ['PUT', 'DELETE'])
      expect(codigo(() => pedir(m, `/turmas/${t.id}/notas/4/avaliacoes/${a.id}`, a))).toBe(
        'nota_da_thematic',
      );
  });

  it('mudar a unidade leva a nota junto; apagar as notas limpa o boletim', () => {
    const t = turma('Teste Interchange 1');
    const [aluno] = t.vinculos.map((v) => v.alunoId);
    const x = marcar([t.id], diaLivre(), ['7-8']);
    const valores = [3, 3, 3, 3];
    pedir('PUT', `/thematic/${x.id}/notas`, [{ alunoId: aluno, anterior: null, valores }]);
    const dados = { data: x.data, tema: 'Music', provas: ['9-10'] };
    pedir('PUT', `/thematic/${x.id}`, dados);
    expect([3, 4].map((p) => total(t.id, aluno, p))).toEqual([null, 12]);
    expect(b.avaliacoes.find((a) => a.thematicId === x.id)!.nome).toBe('Thematic Class: Music');
    for (const ruim of [
      { ...dados, provas: [] },
      { ...dados, data: diaAberto(2) },
    ])
      expect(codigo(() => pedir('PUT', `/thematic/${x.id}`, ruim))).toBe('thematic_com_notas');
    expect(codigo(() => pedir('DELETE', `/thematic/${x.id}`))).toBe('thematic_com_notas');
    pedir('PUT', `/thematic/${x.id}/notas`, [{ alunoId: aluno, anterior: valores, valores: null }]);
    expect(total(t.id, aluno, 4)).toBeNull();
    expect(b.avaliacoes.some((a) => a.thematicId)).toBe(false);
    expect(codigo(() => pedir('DELETE', `/thematic/${x.id}`))).toBe('passou');
  });

  it('não perde recuperação, nem grava por cima de outra pessoa', () => {
    const t = turma('Teste Interchange 1');
    const [aluno] = t.vinculos.map((v) => v.alunoId);
    const x = marcar([t.id], diaLivre(), ['7-8']);
    const valores = [1, 1, 1, 1];
    pedir('PUT', `/thematic/${x.id}/notas`, [{ alunoId: aluno, anterior: null, valores }]);
    const a = b.avaliacoes.find((y) => y.thematicId === x.id)!;
    const nota = b.notas.find((n) => n.avaliacaoId === a.id)!;
    nota.tentativas.push({ valor: 15, data: hoje });
    const limpar = [{ alunoId: aluno, anterior: valores, valores: null }];
    expect(codigo(() => pedir('PUT', `/thematic/${x.id}/notas`, limpar))).toBe(
      'nota_com_recuperacao',
    );
    expect(
      codigo(() => pedir('PUT', `/thematic/${x.id}`, { data: x.data, tema: '', provas: ['9-10'] })),
    ).toBe('nota_com_recuperacao');
    expect(x).toMatchObject({ provas: ['7-8'], notas: [{ alunoId: aluno, valores }] });
    expect(total(t.id, aluno, 3)).toBe(15);
    expect(
      codigo(() =>
        pedir('PUT', `/thematic/${x.id}/notas`, [{ alunoId: aluno, anterior: null, valores }]),
      ),
    ).toBe('conflito');
  });

  it('unidades de valores diferentes não dividem a mesma nota', () => {
    const t = turma('Teste Interchange 1');
    t.avaliacao!.porProva = Array.from({ length: 8 }, (_, i) =>
      t.avaliacao!.criterios.map((c) => ({
        pontos: c.nome === 'Thematic Class' && i === 4 ? 10 : c.pontos,
        minimo: null,
      })),
    );
    expect(codigo(() => marcar([t.id], diaLivre(), ['7-8', '9-10']))).toBe(
      'thematic_pontos_diferentes',
    );
  });
});

describe('dias marcados pela secretaria', () => {
  it('um dia para várias turmas aparece em cada uma e no calendário', () => {
    entrar('secretaria');
    const ids = [1, 2, turma('Teste Interchange 1').id].map((id, i) =>
      i < 2 ? b.turmas[i].id : id,
    );
    const data = diaAberto(1);
    marcar(ids, data);
    for (const id of ids) {
      const f = pedir<ThematicsDaTurma>('GET', `/thematic/turmas/${id}`);
      expect(f.lista).toMatchObject([{ data, tema: 'Heroes', podeMudar: true, podeLancar: false }]);
    }
    const [e, ...resto] = pedir<Evento[]>('GET', `/calendario?de=${data}&ate=${data}`).filter(
      (x) => x.tipo === 'THEMATIC',
    );
    expect(resto).toEqual([]);
    expect(e.turmas.map((t) => t.id).sort()).toEqual([...ids].sort());
    // Turma sem livro e livro sem este critério aceitam o dia, mas não a nota.
    expect(pedir<ThematicsDaTurma>('GET', `/thematic/turmas/${ids[0]}`).unidades).toEqual([]);
    const pippa = turma('Teste Pippa and Pop I');
    expect(pedir<ThematicsDaTurma>('GET', `/thematic/turmas/${pippa.id}`).unidades).toEqual([]);
  });

  it('recusa feriado, dia repetido, lista vazia e unidade para várias turmas, sem marcar nada', () => {
    const [x, y] = b.turmas;
    const data = diaAberto(1);
    marcar([y.id], data);
    expect(codigo(() => marcar([x.id, y.id], data))).toBe('thematic_repetida');
    b.eventos.push({
      ...{ id: 900, tipo: 'FERIADO', titulo: 'Feriado', descricao: '', inicio: data, fim: data },
      ...{ horaInicio: '', horaFim: '', turmaIds: [], anexoIds: [], por: '', em: '' },
    });
    expect(codigo(() => marcar([x.id], data))).toBe('thematic_sem_aula');
    expect(codigo(() => marcar([], diaAberto(2)))).toBe('dados_invalidos');
    expect(codigo(() => marcar([x.id, y.id], diaLivre(), ['1-2']))).toBe('dados_invalidos');
    expect(b.thematics).toHaveLength(1);
  });

  it('vários dias: cada um traz só as turmas com aula, e cada turma vai para o seu', () => {
    const dias = (ds: string[]) => ds.map((d) => pedir<DiaThematic>('GET', `/thematic/dias/${d}`));
    const datas = [1, 2, 3].map(diaAberto);
    const diaDaSemana = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
    const t = turma('Teste Interchange 1');
    t.horarios = [datas[0], datas[2]].map((d) => ({
      ...t.horarios[0],
      dia: diaDaSemana(d),
    }));
    const comEla = dias(datas).filter((d) => d.turmaIds.includes(t.id));
    expect(comEla.map((d) => d.data)).toEqual([datas[0], datas[2]]);
    // Turma sem horário aparece em todos, e a tela a mostra à parte.
    const semHorario = pedir<PainelThematic>('GET', '/thematic').turmas.filter((x) => x.semHorario);
    expect(semHorario).toHaveLength(46);
    expect(dias(datas).every((d) => d.turmaIds.includes(semHorario[0].id))).toBe(true);

    pedir('POST', '/thematic', {
      ...{ tema: '', provas: [] },
      itens: [
        { turmaId: t.id, data: datas[2] },
        { turmaId: semHorario[0].id, data: datas[0] },
      ],
    });
    expect(b.thematics.map((x) => [x.turmaId, x.data])).toEqual([
      [t.id, datas[2]],
      [semHorario[0].id, datas[0]],
    ]);
    const [antes, depois] = dias([datas[0], datas[2]]);
    expect(antes).toMatchObject({ jaMarcadas: [semHorario[0].id] });
    expect(depois.jaMarcadas).toEqual([t.id]);
    expect(depois.turmaIds).not.toContain(t.id);
    const repetido = { turmaId: b.turmas[1].id, data: datas[1] };
    expect(
      codigo(() =>
        pedir('POST', '/thematic', { tema: '', provas: [], itens: [repetido, repetido] }),
      ),
    ).toBe('dados_invalidos');
  });

  it('o professor marca e muda o dia só nas próprias turmas', () => {
    const minha = turma('Teste Interchange 1');
    const outra = turma('Teste Interchange 3');
    const daEscola = marcar([minha.id], diaAberto(1));
    entrar('professor');
    const p = pedir<PainelThematic>('GET', '/thematic');
    expect(p.turmas).toHaveLength(18);
    expect(p.proximas.map((x) => x.id)).toEqual([daEscola.id]);
    const novo = { data: diaLivre(), tema: 'Food', provas: ['7-8'] };
    expect(pedir<FolhaThematic>('PUT', `/thematic/${daEscola.id}`, novo).thematic).toMatchObject({
      ...novo,
      podeLancar: true,
    });
    expect(codigo(() => marcar([outra.id], diaLivre()))).toBe('nao_encontrado');
  });

  it('a secretaria não lança nota', () => {
    const t = turma('Teste Interchange 1');
    const x = marcar([t.id], diaLivre(), ['7-8']);
    entrar('secretaria');
    expect(pedir<FolhaThematic>('GET', `/thematic/${x.id}`).thematic.podeLancar).toBe(false);
    expect(codigo(() => pedir('PUT', `/thematic/${x.id}/notas`, []))).toBe('sem_permissao');
  });
});

describe('quem já usava o link', () => {
  it('ganha o módulo; nas turmas de teste, a nota dos critérios é a mesma do boletim', () => {
    const antigo = bancoInicial();
    antigo.versao = 33;
    antigo.turmas = antigo.turmas.filter((t) => t.nome !== 'Teste Interchange 2');
    for (const a of antigo.avaliacoes)
      if (a.thematicId) {
        delete a.thematicId;
        a.nome = a.criterio;
      }
    const notas = structuredClone(antigo.notas);
    delete (antigo as Partial<Banco>).thematics;
    for (const c of Object.values(antigo.cargos))
      c.permissoes = c.permissoes.filter((p) => !p.startsWith('thematic'));
    localStorage.setItem(MARCADOR, JSON.stringify(antigo));
    const n = lerBanco();
    expect(n.notas).toEqual(notas);
    expect(n.turmas.some((t) => t.nome === 'Teste Interchange 2')).toBe(false);
    for (const c of Object.values(n.cargos)) expect(c.permissoes).toContain('thematic:marcar');
    const comNota = n.thematics.filter((x) => x.notas.length);
    expect(comNota.length).toBeGreaterThan(40);
    for (const x of comNota) {
      const a = n.avaliacoes.find((y) => y.thematicId === x.id)!;
      for (const { alunoId, valores } of x.notas) {
        const nota = n.notas.find((y) => y.avaliacaoId === a.id && y.alunoId === alunoId)!;
        expect(valores.reduce((s, v) => s + v, 0)).toBeCloseTo(nota.tentativas[0].valor);
        expect(Math.max(...valores)).toBeLessThanOrEqual(a.maximo / 4);
      }
    }
  });

  it('turma com aluno de verdade ou nota mudada à mão não ganha critérios inventados', () => {
    expect(bancoDaEscola().thematics).toEqual([]);
    expect(bancoDeExemplos().thematics).toEqual([]);
    const n = bancoInicial();
    n.thematics = [];
    for (const a of n.avaliacoes)
      if (a.thematicId) {
        delete a.thematicId;
        a.nome = a.criterio;
      }
    const [real, mexida] = ['Teste Interchange 1', 'Teste Interchange 3'].map((nome) =>
      n.turmas.find((t) => t.nome === nome)!,
    );
    n.alunos.find((a) => a.id === real.vinculos[0].alunoId)!.observacao = '';
    const a = n.avaliacoes.find((x) => x.turmaId === mexida.id && x.criterio === 'Thematic Class')!;
    n.alteracoes.push({
      ...{ avaliacaoId: a.id, alunoId: mexida.vinculos[0].alunoId, tentativa: 0 },
      ...{ de: 1, para: 2, por: 'Teste', em: '' },
    } as Banco['alteracoes'][number]);
    thematicsDeTeste(n);
    expect(n.thematics.some((x) => x.turmaId === real.id)).toBe(false);
    expect(a.thematicId).toBeUndefined();
    expect(n.thematics.some((x) => x.turmaId === mexida.id)).toBe(true);
  });
});
