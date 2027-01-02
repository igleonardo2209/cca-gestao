import type { Evento } from '../app/features/calendario/modelos';
import {
  AlunoThematic,
  CRITERIOS_THEMATIC,
  DadosThematic,
  DiaThematic,
  ehThematic,
  FolhaThematic,
  MAX_TEMA,
  maximoPorCriterio,
  nomeNaNota,
  NotaThematic,
  NovasThematics,
  PainelThematic,
  somar,
  ThematicClass,
  ThematicsDaTurma,
  UnidadeThematic,
} from '../app/features/thematic/modelos';
import { dataValida, hojeIso, somarDias } from '../app/shared/formatos';
import { proximoId } from './acessos';
import { diaSemAula } from './calendario';
import { type PontosGravados, segundaDe } from './champions';
import { aulasNoDia } from './frequencia';
import { Banco, permissoesDe, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import {
  alunosDe,
  criar,
  criteriosNa,
  notaDe,
  notaValida,
  podeLancar,
  registrar,
  semDividir,
} from './notas';
import { ciclosDe, cicloNaData, diaLetivo, provasDe, travaDasNotas } from './regras-turma';
import { daTurma, TurmaGravada, turmasVisiveis } from './turmas';

export interface ThematicGravada extends DadosThematic {
  id: number;
  turmaId: number;
  /** O livro da turma, fixado na primeira nota. Antes disso, vale o livro do dia. */
  ciclo: number | null;
  /** Os quatro critérios de cada aluno. A soma fica em `notas`, de onde sai o boletim. */
  notas: { alunoId: number; valores: number[] }[];
  /** Quanto cada apresentação dá no Champions, fixado na primeira nota. */
  pontos?: number;
  por: string;
  em: string;
}

const turmaDe = (b: Banco, id: number) => b.turmas.find((t) => t.id === id)!;
const livroNoDia = (b: Banco, x: ThematicGravada): TurmaGravada => {
  const t = turmaDe(b, x.turmaId);
  return ciclosDe(t).find((c) => c.ciclo === x.ciclo) ?? cicloNaData(t, x.data);
};
const criterioNa = (t: TurmaGravada, prova: string) =>
  semDividir(t, prova)
    ? undefined
    : criteriosNa(t, prova).find((c) => ehThematic(c.nome) && !c.tarefas && c.pontos > 0);

/** Unidades do livro que dão pontos à Thematic Class, com quanto valem. */
function unidadesDe(b: Banco, t: TurmaGravada, alem?: number): UnidadeThematic[] {
  return provasDe(t).flatMap((prova) => {
    const c = criterioNa(t, prova);
    if (!c) return [];
    const outras = b.avaliacoes.filter(
      (a) =>
        a.turmaId === t.id &&
        a.ciclo === t.ciclo &&
        a.prova === prova &&
        a.criterio === c.nome &&
        (a.thematicId === undefined || a.thematicId !== alem),
    );
    return [
      {
        prova,
        pontos: c.pontos,
        jaTemNota: outras.some((a) => b.notas.some((n) => n.avaliacaoId === a.id)),
      },
    ];
  });
}

/** Com alcance só das próprias turmas, a pessoa marca onde dá aula. */
const podeMarcarEm = (b: Banco, t: TurmaGravada, u: UsuarioSimulado): boolean => {
  const alcance = permissoesDe(b, u)['thematic:marcar'];
  return (
    turmaDe(b, t.id).situacao === 'ATIVA' && (alcance === 'TODOS' || (!!alcance && daTurma(t, u)))
  );
};

function ler(b: Banco, x: ThematicGravada, u: UsuarioSimulado): ThematicClass {
  const t = livroNoDia(b, x);
  const { emoji, nome } = turmaDe(b, x.turmaId);
  const unidades = unidadesDe(b, t);
  const provas = x.provas.filter((p) => unidades.some((y) => y.prova === p));
  const aberta = podeLancar(b, t, u);
  return {
    id: x.id,
    data: x.data,
    tema: x.tema,
    provas,
    turmaId: x.turmaId,
    turma: nome,
    emoji,
    livro: b.livros.find((l) => l.id === t.livroId)?.nome ?? '',
    temNota: unidades.length > 0,
    alunos: alunosDe(b, t).length,
    comNota: x.notas.length,
    // Depois da nota, mudar o dia ou a unidade mexe no boletim.
    podeMudar: podeMarcarEm(b, t, u) && (!x.notas.length || aberta),
    podeLancar: aberta && provas.length > 0 && x.data <= hojeIso(),
  };
}

const alcancadas = (b: Banco, u: UsuarioSimulado) => {
  const visiveis = new Set(turmasVisiveis(b, u).map((t) => t.id));
  return b.thematics.filter((x) => visiveis.has(x.turmaId));
};
const porData = (x: ThematicClass, y: ThematicClass) =>
  x.data.localeCompare(y.data) || x.turma.localeCompare(y.turma, 'pt-BR');

function painel(b: Banco, u: UsuarioSimulado): PainelThematic {
  const hoje = hojeIso();
  const lista = alcancadas(b, u)
    .map((x) => ler(b, x, u))
    .sort(porData);
  const turmas = turmasVisiveis(b, u)
    .filter((t) => podeMarcarEm(b, t, u))
    .map(({ id, nome, emoji, idioma, horarios }) => ({
      ...{ id, nome, emoji, idioma },
      semHorario: !horarios.length,
    }))
    .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
  return {
    podeMarcar: turmas.length > 0,
    turmas,
    proximas: lista.filter((x) => x.data >= hoje && !x.comNota),
    passadas: lista.filter((x) => x.data < hoje || x.comNota).reverse(),
  };
}

function daFicha(b: Banco, t: TurmaGravada, u: UsuarioSimulado): ThematicsDaTurma {
  return {
    podeMarcar: podeMarcarEm(b, t, u),
    unidades: unidadesDe(b, ciclosDe(t).at(-1)!),
    lista: b.thematics
      .filter((x) => x.turmaId === t.id)
      .map((x) => ler(b, x, u))
      .sort((x, y) => porData(y, x)),
  };
}

function folha(b: Banco, x: ThematicGravada, u: UsuarioSimulado): FolhaThematic {
  const t = livroNoDia(b, x);
  const thematic = ler(b, x, u);
  const unidades = unidadesDe(b, t, x.id);
  return {
    thematic,
    unidades,
    pontos: unidades.find((y) => y.prova === thematic.provas[0])?.pontos ?? null,
    champions: {
      cada: x.pontos ?? valorDaApresentacao(b),
      total: pontosDaThematic(b)
        .filter((p) => p.fonte!.id === x.id)
        .reduce((s, p) => s + p.quantidade * p.pontos, 0),
    },
    alunos: alunosDe(b, t).map(({ id, codigo, nome }): AlunoThematic => ({
      id,
      codigo,
      nome,
      valores: x.notas.find((n) => n.alunoId === id)?.valores ?? null,
    })),
  };
}

// ───────────── CCA Champions ─────────────

const criterioDaApresentacao = (b: Banco) =>
  b.championsCriterios.find((c) => c.origem === 'THEMATIC')!;
export const valorDaApresentacao = (b: Banco): number => criterioDaApresentacao(b).pontos;

/** Sem livro, ou com livro sem esta nota, a turma só pontua se alguém lançar à mão. */
export const temNotaNaSemana = (b: Banco, t: TurmaGravada, semana: string): boolean =>
  unidadesDe(b, cicloNaData(t, somarDias(semana, 6))).length > 0;

/**
 * Quem apresentou dá pontos à turma, uma vez por Thematic Class, na semana do dia dela.
 * Calculados a cada leitura, como os do Conversation Club: corrigir a nota corrige o Champions.
 */
export function pontosDaThematic(b: Banco): PontosGravados[] {
  if (!b.thematics.some((x) => x.notas.length)) return [];
  const criterioId = criterioDaApresentacao(b).id;
  // O que já foi lançado à mão na semana era pelas mesmas apresentações: não soma de novo.
  const aMao = new Map(
    b.championsPontos
      .filter((p) => p.criterioId === criterioId)
      .map((p) => [
        `${p.turmaId} ${p.semana}`,
        { nomes: new Set(p.alunoIds), semNome: p.alunoIds.length ? 0 : p.quantidade },
      ]),
  );
  return [...b.thematics]
    .sort((x, y) => x.data.localeCompare(y.data))
    .flatMap((x) => {
      const semana = segundaDe(x.data);
      const ja = aMao.get(`${x.turmaId} ${semana}`);
      const alunoIds = x.notas
        // Zero nos quatro critérios é de quem não apresentou.
        .filter((n) => n.valores.some((v) => v > 0))
        .map((n) => n.alunoId)
        .filter((id) => !ja || !(ja.nomes.delete(id) || ja.semNome-- > 0));
      if (!alunoIds.length || !x.pontos) return [];
      return [
        {
          ...{ id: 0, semana, turmaId: x.turmaId, criterioId, alunoIds, pontos: x.pontos },
          ...{ quantidade: alunoIds.length, por: x.por, em: x.em },
          fonte: { origem: 'THEMATIC', id: x.id, data: x.data, tema: x.tema },
        },
      ];
    });
}

// ───────────── Gravação ─────────────

function conferirDia(b: Banco, t: TurmaGravada, data: string, atual?: ThematicGravada): void {
  exigirValido(dataValida(data) && diaLetivo(b, data));
  if (diaSemAula(b, t, data)) throw new Falha(409, 'thematic_sem_aula', { turma: t.nome });
  if (b.thematics.some((x) => x !== atual && x.turmaId === t.id && x.data === data))
    throw new Falha(409, 'thematic_repetida', { turma: t.nome });
}
/** Uma nota só vale igual em todas as unidades se todas derem os mesmos pontos. */
function conferirUnidades(b: Banco, t: TurmaGravada, provas: string[]): string[] {
  const unidades = unidadesDe(b, t);
  const escolhidas = unidades.filter((y) => provas.includes(y.prova));
  exigirValido(escolhidas.length === new Set(provas).size);
  if (new Set(escolhidas.map((y) => y.pontos)).size > 1)
    throw new Falha(409, 'thematic_pontos_diferentes');
  return escolhidas.map((y) => y.prova);
}
const conferirTema = (tema: string): string => {
  exigirValido(tema.trim().length <= MAX_TEMA);
  return tema.trim();
};

function dia(b: Banco, data: string, u: UsuarioSimulado): DiaThematic {
  exigirValido(dataValida(data));
  const comAula = diaLetivo(b, data)
    ? turmasVisiveis(b, u).filter(
        (t) =>
          podeMarcarEm(b, t, u) &&
          (!t.horarios.length || aulasNoDia(t, data).length > 0) &&
          !diaSemAula(b, t, data),
      )
    : [];
  const ja = new Set(b.thematics.filter((x) => x.data === data).map((x) => x.turmaId));
  return {
    data,
    turmaIds: comAula.filter((t) => !ja.has(t.id)).map((t) => t.id),
    jaMarcadas: comAula.filter((t) => ja.has(t.id)).map((t) => t.id),
  };
}

function marcar(b: Banco, d: NovasThematics, u: UsuarioSimulado): object {
  const tema = conferirTema(d.tema);
  exigirValido(new Set(d.itens.map((x) => `${x.turmaId} ${x.data}`)).size === d.itens.length);
  const novas = d.itens.map(({ turmaId, data }) => {
    const t = turmasVisiveis(b, u).find((x) => x.id === turmaId);
    if (!t) throw new Falha(404, 'nao_encontrado');
    if (!podeMarcarEm(b, t, u)) throw new Falha(403, 'sem_permissao');
    conferirDia(b, t, data);
    return { t, data };
  });
  // Turmas diferentes podem estar em livros diferentes: a unidade é escolhida em cada uma.
  exigirValido(novas.length > 0 && (novas.length === 1 || !d.provas.length));
  const provas = conferirUnidades(b, cicloNaData(novas[0].t, novas[0].data), d.provas);
  for (const { t, data } of novas)
    b.thematics.push({
      id: proximoId(b.thematics),
      turmaId: t.id,
      ciclo: null,
      data,
      tema,
      provas,
      notas: [],
      por: u.nome,
      em: new Date().toISOString(),
    });
  return {};
}

const ligadas = (b: Banco, x: ThematicGravada) => b.avaliacoes.filter((a) => a.thematicId === x.id);

/**
 * Leva as somas para o boletim: uma avaliação em cada unidade escolhida.
 * Confere tudo antes de mudar, porque recuperação lançada não pode se perder.
 */
function levarAoBoletim(
  b: Banco,
  x: ThematicGravada,
  t: TurmaGravada,
  novo: Pick<ThematicGravada, 'data' | 'tema' | 'provas' | 'notas'>,
  u: UsuarioSimulado,
): void {
  const provas = novo.notas.length ? novo.provas : [];
  const comNota = new Set(novo.notas.map((n) => n.alunoId));
  const saem = new Set(
    ligadas(b, x)
      .filter((a) => !provas.includes(a.prova))
      .map((a) => a.id),
  );
  const ficam = new Set(ligadas(b, x).map((a) => a.id));
  const perdidas = b.notas.filter(
    (n) => saem.has(n.avaliacaoId) || (ficam.has(n.avaliacaoId) && !comNota.has(n.alunoId)),
  );
  if (perdidas.some((n) => n.tentativas.length > 1)) throw new Falha(409, 'nota_com_recuperacao');

  Object.assign(x, novo);
  for (const n of perdidas)
    if (!saem.has(n.avaliacaoId))
      registrar(b, u, {
        avaliacaoId: n.avaliacaoId,
        alunoId: n.alunoId,
        tentativa: 0,
        de: n.tentativas[0].valor,
        para: null,
      });
  b.notas = b.notas.filter((n) => !perdidas.includes(n));
  b.avaliacoes = b.avaliacoes.filter((a) => !saem.has(a.id));
  b.alteracoes = b.alteracoes.filter((a) => !saem.has(a.avaliacaoId));
  x.ciclo = provas.length ? t.ciclo : null;
  x.pontos = provas.length ? (x.pontos ?? valorDaApresentacao(b)) : undefined;
  for (const prova of provas) {
    const c = criterioNa(t, prova)!;
    const nome = nomeNaNota(x.tema);
    const a =
      ligadas(b, x).find((y) => y.prova === prova) ??
      criar(
        b,
        t,
        prova,
        { criterio: c.nome, nome, descricao: '', data: x.data, maximo: c.pontos, peso: 1 },
        u,
      );
    Object.assign(a, { thematicId: x.id, nome, data: x.data });
    for (const { alunoId, valores } of x.notas) {
      const valor = somar(valores, c.pontos);
      const atual = notaDe(b, a.id, alunoId);
      if (!atual) {
        b.notas.push({ avaliacaoId: a.id, alunoId, tentativas: [{ valor, data: hojeIso() }] });
        continue;
      }
      const de = atual.tentativas[0].valor;
      if (de === valor) continue;
      atual.tentativas[0].valor = valor;
      registrar(b, u, { avaliacaoId: a.id, alunoId, tentativa: 0, de, para: valor });
    }
  }
}

function editar(b: Banco, x: ThematicGravada, d: DadosThematic, u: UsuarioSimulado): void {
  const tema = conferirTema(d.tema);
  if (d.data !== x.data) conferirDia(b, turmaDe(b, x.turmaId), d.data, x);
  const t = x.notas.length ? livroNoDia(b, x) : cicloNaData(turmaDe(b, x.turmaId), d.data);
  const provas = conferirUnidades(b, t, d.provas);
  if (x.notas.length) {
    if (!podeLancar(b, t, u)) throw travaDasNotas(b, t, u) ?? new Falha(403, 'sem_permissao');
    if (d.data > hojeIso() || !provas.length) throw new Falha(409, 'thematic_com_notas');
    const pontos = (p: string) => criterioNa(t, p)!.pontos;
    // Os critérios foram dados sobre um total: outro total não caberia neles.
    if (pontos(provas[0]) !== pontos(x.provas[0])) throw new Falha(409, 'thematic_com_notas');
  }
  levarAoBoletim(b, x, t, { data: d.data, tema, provas, notas: x.notas }, u);
}

function lancar(b: Banco, x: ThematicGravada, notas: NotaThematic[], u: UsuarioSimulado): void {
  const t = livroNoDia(b, x);
  const trava = travaDasNotas(b, t, u);
  if (trava) throw trava;
  const provas = conferirUnidades(b, t, ler(b, x, u).provas);
  if (!provas.length) throw new Falha(409, 'thematic_sem_unidade');
  if (x.data > hojeIso()) throw new Falha(409, 'avaliacao_futura', { nome: nomeNaNota(x.tema) });
  const maximo = maximoPorCriterio(criterioNa(t, provas[0])!.pontos);
  const daTurmaAgora = new Set(alunosDe(b, t).map((a) => a.id));
  const novas = new Map(x.notas.map((n) => [n.alunoId, n.valores]));
  for (const { alunoId, anterior, valores } of notas) {
    const atual = novas.get(alunoId) ?? null;
    if (!daTurmaAgora.has(alunoId) || String(atual) !== String(anterior))
      throw new Falha(409, 'conflito');
    // Os quatro juntos ou nenhum: sem um deles, a soma pareceria uma nota baixa.
    exigirValido(
      valores === null ||
        (valores.length === CRITERIOS_THEMATIC.length &&
          valores.every((v) => notaValida(v, maximo))),
    );
    if (valores) novas.set(alunoId, valores);
    else novas.delete(alunoId);
  }
  const lista = [...novas].map(([alunoId, valores]) => ({ alunoId, valores }));
  levarAoBoletim(b, x, t, { data: x.data, tema: x.tema, provas, notas: lista }, u);
}

/** Devolve `undefined` quando a chamada não é deste módulo. */
export function rotasThematic(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const daTurmaUrl = /^\/api\/thematic\/turmas\/(\d+)$/.exec(url);
  if (daTurmaUrl && metodo === 'GET') {
    exigir('thematic:ver');
    const t = turmasVisiveis(b, u).find((x) => x.id === Number(daTurmaUrl[1]));
    if (!t) throw new Falha(404, 'nao_encontrado');
    return daFicha(b, t, u);
  }
  const doDia = /^\/api\/thematic\/dias\/([\d-]+)$/.exec(url);
  if (doDia && metodo === 'GET') {
    exigir('thematic:marcar');
    return dia(b, doDia[1], u);
  }
  const rota = /^\/api\/thematic(?:\/(\d+)(\/notas)?)?$/.exec(url);
  if (!rota) return undefined;
  exigir(metodo === 'GET' ? 'thematic:ver' : rota[2] ? 'notas:lancar' : 'thematic:marcar');
  if (!rota[1]) {
    if (metodo === 'GET') return painel(b, u);
    return metodo === 'POST' ? marcar(b, corpo as NovasThematics, u) : undefined;
  }
  const x = alcancadas(b, u).find((y) => y.id === Number(rota[1]));
  if (!x) throw new Falha(404, 'nao_encontrado');
  if (metodo === 'GET' && !rota[2]) return folha(b, x, u);
  if (metodo === 'PUT' && rota[2]) lancar(b, x, corpo as NotaThematic[], u);
  else if (rota[2]) return undefined;
  else {
    if (!podeMarcarEm(b, turmaDe(b, x.turmaId), u)) throw new Falha(403, 'sem_permissao');
    if (metodo === 'PUT') editar(b, x, corpo as DadosThematic, u);
    else if (metodo === 'DELETE') {
      if (x.notas.length) throw new Falha(409, 'thematic_com_notas');
      b.thematics = b.thematics.filter((y) => y !== x);
      return {};
    } else return undefined;
  }
  return folha(b, x, u);
}

/** Os dias marcados aparecem no calendário. Turmas com o mesmo tema no mesmo dia ficam juntas. */
export function thematicsNoCalendario(b: Banco, visiveis: TurmaGravada[]): Evento[] {
  const dias = new Map<string, Evento>();
  for (const x of b.thematics) {
    const t = visiveis.find((y) => y.id === x.turmaId);
    if (!t) continue;
    const chave = `${x.data} ${x.tema}`;
    const e = dias.get(chave) ?? {
      ...{ id: null, tipo: 'THEMATIC' as const, titulo: x.tema, descricao: '' },
      ...{ inicio: x.data, fim: x.data, horaInicio: '', horaFim: '' },
      ...{ geral: false, turmas: [], anexos: [], por: x.por, em: x.em },
    };
    e.turmas.push({ id: t.id, nome: t.nome, emoji: t.emoji, idioma: t.idioma });
    dias.set(chave, e);
  }
  return [...dias.values()];
}

/** Quem já usava o sistema ganha o módulo com o que cada cargo pode de fábrica. */
export function comThematic(b: Banco): void {
  b.thematics ??= [];
  for (const { permissoes } of Object.values(b.cargos))
    if (permissoes.includes('turmas:ver') && !permissoes.includes('thematic:ver'))
      permissoes.push('thematic:ver', 'thematic:marcar');
}
