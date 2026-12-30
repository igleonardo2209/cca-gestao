import { beforeEach, describe, expect, it } from 'vitest';
import type { FolhaThematic } from '../app/features/thematic/modelos';
import type { HistoricoChampions, ItemSemana, SemanaChampions } from '../app/features/tv/modelos';
import { hojeIso, somarDias } from '../app/shared/formatos';
import { responder } from './api-simulada';
import { diaSemAula } from './calendario';
import { Banco, bancoInicial, migrar, VERSAO_BANCO } from './dados';
import { segundaDe } from './champions';

let b: Banco;
const pedir = <T>(metodo: string, url: string, corpo: unknown = null) =>
  responder(b, metodo, `/api${url}`, corpo) as T;
const entrar = (conta: string) =>
  pedir('POST', '/sessao', { email: `${conta}@demo.example`, senha: 'demo-cca-2027' });
const codigo = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as { codigo: string }).codigo;
  }
  return 'passou';
};
const turma = (nome: string) => b.turmas.find((t) => t.nome === nome)!;
const diasPassados = () => {
  const dias: string[] = [];
  for (let d = somarDias(hojeIso(), -1); dias.length < 12; d = somarDias(d, -1))
    if (!b.turmas.some((t) => diaSemAula(b, t, d))) dias.push(d);
  return dias;
};
const marcar = (turmaId: number, data: string, provas: string[]) => {
  pedir('POST', '/thematic', { tema: 'Water', provas, itens: [{ turmaId, data }] });
  return b.thematics.at(-1)!.id;
};
const lancar = (id: number, notas: Record<number, number[] | null>) =>
  pedir<FolhaThematic>(
    'PUT',
    `/thematic/${id}/notas`,
    Object.entries(notas).map(([alunoId, valores]) => ({
      alunoId: Number(alunoId),
      anterior:
        b.thematics.find((x) => x.id === id)!.notas.find((n) => n.alunoId === Number(alunoId))
          ?.valores ?? null,
      valores,
    })),
  );
const semana = (data: string) => pedir<SemanaChampions>('GET', `/champions/semanas/${data}`);
const pontos = (turmaId: number, data: string) =>
  semana(data)
    .turmas.find((t) => t.id === turmaId)!
    .automaticos.find((x) => x.criterioId === 3);
const aMao = (turmaId: number, data: string, item: Partial<ItemSemana>) =>
  codigo(() =>
    pedir('PUT', `/champions/semanas/${data}/turmas/${turmaId}`, {
      itens: [{ criterioId: 3, quantidade: 0, alunoIds: [], ...item }],
    }),
  );

let t: number;
let x: number;
let y: number;
let dia: string;
let outraSemana: string;
beforeEach(() => {
  b = bancoInicial();
  b.eventos = [];
  b.thematics = [];
  for (const a of b.avaliacoes) delete a.thematicId;
  entrar('direcao');
  t = turma('Teste Interchange 1').id;
  [x, y] = turma('Teste Interchange 1').vinculos.map((v) => v.alunoId);
  const dias = diasPassados();
  dia = dias[0];
  outraSemana = dias.find((d) => segundaDe(d) !== segundaDe(dia))!;
});

describe('nota da Thematic Class no CCA Champions', () => {
  it('cada aluno dá 5 pontos uma vez, mesmo com a nota em duas unidades', () => {
    const id = marcar(t, dia, ['7-8', '9-10']);
    expect(pontos(t, dia)).toMatchObject({ quantidade: 0, pontos: 0 });
    lancar(id, { [x]: [5, 5, 5, 5], [y]: [1, 0, 0, 0] });
    expect(pontos(t, dia)).toMatchObject({ quantidade: 2, pontos: 10 });
    lancar(id, { [x]: [2, 2, 2, 2] });
    expect(pontos(t, dia)).toMatchObject({ quantidade: 2, pontos: 10 });
    const { placar } = semana(dia);
    if (placar.ate) expect(placar.turmas.find((z) => z.id === t)!.pontos).toBe(10);
  });

  it('zero nos quatro critérios não pontua, e apagar a nota tira os pontos', () => {
    const id = marcar(t, dia, ['7-8']);
    lancar(id, { [x]: [0, 0, 0, 0], [y]: [3, 3, 3, 3] });
    expect(pontos(t, dia)!.pontos).toBe(5);
    lancar(id, { [y]: null });
    expect(pontos(t, dia)!.pontos).toBe(0);
  });

  it('vale na semana da Thematic Class, e muda junto com a data', () => {
    const id = marcar(t, dia, ['7-8']);
    lancar(id, { [x]: [3, 3, 3, 3] });
    pedir('PUT', `/thematic/${id}`, { data: outraSemana, tema: 'Water', provas: ['7-8'] });
    expect(pontos(t, dia)!.pontos).toBe(0);
    expect(pontos(t, outraSemana)!.pontos).toBe(5);
  });

  it('mudar o valor não muda a que já tem nota', () => {
    const id = marcar(t, dia, ['7-8']);
    lancar(id, { [x]: [3, 3, 3, 3] });
    pedir('PUT', '/champions/criterios/3', { nome: 'Apresentação', pontos: 50 });
    lancar(id, { [y]: [3, 3, 3, 3] });
    expect(pontos(t, dia)!.pontos).toBe(10);
  });

  it('não se lança à mão nem se remove, a não ser onde não existe essa nota', () => {
    expect(aMao(t, dia, { alunoIds: [x] })).toBe('pontos_da_thematic');
    expect(codigo(() => pedir('DELETE', '/champions/criterios/3'))).toBe('pontos_da_thematic');
    const pippa = turma('Teste Pippa and Pop I');
    expect(pontos(pippa.id, dia)).toBeUndefined();
    expect(aMao(pippa.id, dia, { alunoIds: [pippa.vinculos[0].alunoId] })).toBe('passou');
  });

  it('o que já estava lançado à mão na semana não soma de novo', () => {
    const lancado = (item: Partial<ItemSemana>) =>
      (b.championsPontos = [
        {
          ...{ id: 1, semana: segundaDe(dia), turmaId: t, criterioId: 3, pontos: 5 },
          ...{ quantidade: 1, alunoIds: [], por: '', em: '', ...item },
        },
      ]);
    const id = marcar(t, dia, ['7-8']);
    lancar(id, { [x]: [3, 3, 3, 3], [y]: [3, 3, 3, 3] });
    lancado({ alunoIds: [x] });
    expect(pontos(t, dia)).toMatchObject({ quantidade: 1, pontos: 5 });
    lancado({ quantidade: 1 });
    expect(pontos(t, dia)).toMatchObject({ quantidade: 1, pontos: 5 });
  });

  it('o histórico diz de onde veio cada ponto e soma o mesmo que a classificação', () => {
    const id = marcar(t, dia, ['7-8']);
    const f = lancar(id, { [x]: [3, 3, 3, 3], [y]: [0, 0, 0, 0] });
    expect(f.champions).toEqual({ cada: 5, total: 5 });
    b.championsPontos = [
      {
        ...{ id: 1, semana: segundaDe(outraSemana), turmaId: t, criterioId: 99, pontos: 7 },
        ...{ quantidade: 2, alunoIds: [], por: 'Lia', em: '' },
      },
    ];
    const h = pedir<HistoricoChampions>('GET', '/champions/historico/geral');
    expect(h.itens).toHaveLength(2);
    expect(h.itens[0]).toMatchObject({
      ...{ data: dia, turmaId: t, origem: 'THEMATIC', tema: 'Water', total: 5 },
      ...{ rota: `/thematic-class/${id}`, alunos: [b.alunos.find((a) => a.id === x)!.nome] },
    });
    // A forma de pontuar 99 não existe mais.
    expect(h.itens[1]).toMatchObject({ criterio: '', origem: 'A_MAO', por: 'Lia', total: 14 });
    expect(h.turmas.find((z) => z.id === t)!.pontos).toBe(19);
  });

  it('professor vê o histórico de todas as turmas, e só abre a Thematic Class das suas', () => {
    const id = marcar(t, dia, ['7-8']);
    lancar(id, { [x]: [3, 3, 3, 3] });
    const outra = b.turmas.find((z) => z.professorId !== turma('Teste Interchange 1').professorId)!;
    b.championsPontos = [t, outra.id].map((turmaId, i) => ({
      ...{ id: i + 1, semana: segundaDe(dia), turmaId, criterioId: 1, pontos: 10 },
      ...{ quantidade: 1, alunoIds: [], por: '', em: '' },
    }));
    const { colaboradorId } = b.usuarios.find((u) => u.email === 'professor@demo.example')!;
    for (const z of b.turmas)
      if (z.professorId === colaboradorId) z.professorId = outra.professorId;
    b.turmas.find((z) => z.id === t)!.professorId = colaboradorId;
    const comoProfessor = () => {
      pedir('DELETE', '/sessao');
      entrar('professor');
      return pedir<HistoricoChampions>('GET', '/champions/historico/geral');
    };
    const thematic = (h: HistoricoChampions) => h.itens.find((i) => i.origem === 'THEMATIC')!;
    const h = comoProfessor();
    expect(new Set(h.itens.map((i) => i.turmaId))).toEqual(new Set([t, outra.id]));
    expect(h.turmas).toHaveLength(b.turmas.filter((z) => z.situacao === 'ATIVA').length);
    expect(thematic(h).rota).toBe(`/thematic-class/${id}`);
    b.turmas.find((z) => z.id === t)!.professorId = outra.professorId;
    expect(thematic(comoProfessor())).toMatchObject({ rota: null, total: 5 });
  });

  it('quem já usava ganha os pontos das notas que já existem', () => {
    const id = marcar(t, dia, ['7-8']);
    lancar(id, { [x]: [3, 3, 3, 3] });
    b.versao = 34;
    delete b.thematics[0].pontos;
    const antigos = b.championsCriterios as { origem?: string; doClube?: string }[];
    for (const c of antigos) {
      if (c.origem !== 'THEMATIC') c.doClube = c.origem;
      delete c.origem;
    }
    b = migrar(b)!;
    expect(b.versao).toBe(VERSAO_BANCO);
    expect(b.championsCriterios.map((c) => c.origem)).toEqual(['PRESENCA', 'VENCEDOR', 'THEMATIC']);
    expect(pontos(t, dia)!.pontos).toBe(5);
  });
});
