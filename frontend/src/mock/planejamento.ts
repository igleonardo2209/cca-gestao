import {
  AulaPlanejada,
  CAMPOS_PLANO,
  DadosPlano,
  PendenciasPlano,
  Plano,
  PlanoDaAula,
  PlanoEnviado,
} from '../app/features/planejamento/modelos';
import { daAula } from '../app/features/usuarios/modelos';
import { dataValida, hojeIso, somarDias } from '../app/shared/formatos';
import { diaSemAula } from './calendario';
import { Banco, permissoesDe, UsuarioSimulado } from './dados';
import { avisar } from './avisar';
import { exigirValido, Falha } from './falha';
import { alcancaAula, aulasNoDia, naData, substituicaoEm } from './frequencia';
import { cicloNaData, diaLetivo } from './regras-turma';
import { TurmaGravada, turmasVisiveis } from './turmas';

export interface PlanoGravado extends Plano {
  turmaId: number;
  data: string;
}

/** Hoje e os próximos dias em que aula sem planejamento vira aviso. */
const DIAS_A_FRENTE = 14;
const MAX_SEMANAS = 6;
const TAMANHO = 1000;

const planoDe = (b: Banco, t: TurmaGravada, data: string) =>
  b.planos.find((p) => p.turmaId === t.id && p.data === data);
const horariosDe = (t: TurmaGravada, data: string) =>
  aulasNoDia(t, data).sort((x, y) => x.inicio.localeCompare(y.inicio));
/** Dia em que se espera aula: turma ativa, com alunos, em ano letivo cadastrado e fora de feriado e recesso. */
export const temAula = (b: Banco, t: TurmaGravada, data: string) =>
  t.situacao === 'ATIVA' &&
  diaLetivo(b, data) &&
  !diaSemAula(b, t, data) &&
  aulasNoDia(t, data).length > 0 &&
  naData(t, data).length > 0;

function resumo(b: Banco, t: TurmaGravada, data: string, u: UsuarioSimulado): AulaPlanejada {
  const horarios = horariosDe(t, data);
  const ciclo = cicloNaData(t, data);
  const professorId = substituicaoEm(t, data)?.substitutoId ?? ciclo.professorId;
  return {
    turmaId: t.id,
    turma: t.nome,
    emoji: t.emoji,
    livro: b.livros.find((l) => l.id === ciclo.livroId)!.nome,
    professor: b.equipe.find((c) => c.id === professorId)!.nome,
    data,
    inicio: horarios[0]?.inicio ?? '',
    fim: horarios.at(-1)?.fim ?? '',
    situacao: planoDe(b, t, data)?.situacao ?? 'FALTA',
    podePlanejar: alcancaAula(b, t, data, u, 'planejamento:editar'),
  };
}

function semana(b: Banco, turmas: TurmaGravada[], de: string, ate: string, u: UsuarioSimulado) {
  exigirValido(dataValida(de) && dataValida(ate) && ate >= de);
  exigirValido(ate < somarDias(de, MAX_SEMANAS * 7));
  const aulas: AulaPlanejada[] = [];
  for (let d = de; d <= ate; d = somarDias(d, 1))
    for (const t of turmas)
      if (planoDe(b, t, d) || temAula(b, t, d)) aulas.push(resumo(b, t, d, u));
  return aulas.sort(
    (x, y) =>
      x.data.localeCompare(y.data) ||
      x.inicio.localeCompare(y.inicio) ||
      x.turma.localeCompare(y.turma, 'pt-BR'),
  );
}

/** O professor recebe as aulas que ele pode planejar; coordenação e direção, as de todos. */
export function pendencias(b: Banco, turmas: TurmaGravada[], u: UsuarioSimulado): PendenciasPlano {
  const hoje = hojeIso();
  const todas = permissoesDe(b, u)['planejamento:ver'] === 'TODOS';
  const minhas = (a: AulaPlanejada) => todas || a.podePlanejar;
  const aulas = semana(
    b,
    turmas,
    hoje,
    somarDias(hoje, b.parametros.diasPlanejamento - 1),
    u,
  ).filter(minhas);
  const faltam: PendenciasPlano['faltam'] = [];
  for (const { turmaId, turma, emoji, professor, data, podePlanejar } of aulas.filter(
    (a) => a.situacao === 'FALTA',
  )) {
    const x = faltam.find((f) => f.turmaId === turmaId && f.professor === professor);
    if (x) x.datas.push(data);
    else faltam.push({ turmaId, turma, emoji, professor, datas: [data], podePlanejar });
  }
  return {
    dias: b.parametros.diasPlanejamento,
    faltam,
    // Depois da aula, o pedido de ajuste deixa de ser cobrado.
    ajustes: b.planos
      .filter((p) => p.situacao === 'AJUSTE_SOLICITADO' && p.data >= hoje)
      .flatMap((p) => turmas.filter((t) => t.id === p.turmaId).map((t) => resumo(b, t, p.data, u)))
      .filter(minhas)
      .sort((x, y) => x.data.localeCompare(y.data)),
  };
}

function detalhe(b: Banco, t: TurmaGravada, data: string, u: UsuarioSimulado): PlanoDaAula {
  const gravado = planoDe(b, t, data);
  let proxima: string | null = null;
  for (let i = 1; !proxima && i <= DIAS_A_FRENTE; i++)
    if (temAula(b, t, somarDias(data, i))) proxima = somarDias(data, i);
  let plano: Plano | null = null;
  if (gravado) {
    const { turmaId: _t, data: _d, ...resto } = gravado;
    plano = { ...resto, edicoes: [...resto.edicoes].reverse() };
  }
  return {
    ...resumo(b, t, data, u),
    plano,
    podeComentar: t.situacao === 'ATIVA' && 'planejamento:comentar' in permissoesDe(b, u),
    dada: b.aulas.some((a) => a.turmaId === t.id && a.data === data),
    proxima,
  };
}

function gravar(b: Banco, t: TurmaGravada, data: string, e: PlanoEnviado, u: UsuarioSimulado) {
  const dados = Object.fromEntries(CAMPOS_PLANO.map((c) => [c, e[c].trim()])) as DadosPlano;
  exigirValido(dados.conteudo && CAMPOS_PLANO.every((c) => dados[c].length <= TAMANHO));
  const em = new Date().toISOString();
  const atual = planoDe(b, t, data);
  if (!atual) {
    b.planos.push({
      turmaId: t.id,
      data,
      ...dados,
      situacao: 'REGISTRADO',
      por: u.nome,
      em,
      comentarios: [],
      edicoes: [],
    });
    return;
  }
  const antes = CAMPOS_PLANO.filter((c) => atual[c] !== dados[c]).map((campo) => ({
    campo,
    texto: atual[campo],
  }));
  if (!antes.length) throw new Falha(409, 'plano_igual');
  Object.assign(atual, dados);
  atual.edicoes.push({ por: u.nome, em, antes });
  // Pedido que chegou enquanto a pessoa escrevia continua em aberto.
  if (atual.situacao === 'AJUSTE_SOLICITADO' && e.vistos === atual.comentarios.length)
    atual.situacao = 'AJUSTADO';
}

export function rotasPlanejamento(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const [caminho, busca] = url.split('?');
  if (caminho === '/api/planejamento' && metodo === 'GET') {
    exigir('planejamento:ver');
    const q = new URLSearchParams(busca);
    return semana(b, turmasVisiveis(b, u), q.get('de') ?? '', q.get('ate') ?? '', u);
  }
  if (caminho === '/api/planejamento/pendencias' && metodo === 'GET') {
    exigir('planejamento:ver');
    return pendencias(b, turmasVisiveis(b, u), u);
  }
  const rota = /^\/api\/turmas\/(\d+)\/planos\/([\d-]+)(\/comentarios)?$/.exec(caminho);
  if (!rota) return undefined;
  exigir('planejamento:ver');
  const t = turmasVisiveis(b, u).find((x) => x.id === Number(rota[1]));
  const data = rota[2];
  if (!t || !dataValida(data) || !(diaLetivo(b, data) || planoDe(b, t, data)))
    throw new Falha(404, 'nao_encontrado');
  if (metodo === 'GET' && !rota[3]) return detalhe(b, t, data, u);
  if (t.situacao === 'ENCERRADA') throw new Falha(409, 'turma_encerrada');
  if (metodo === 'PUT' && !rota[3]) {
    if (!alcancaAula(b, t, data, u, 'planejamento:editar')) throw new Falha(403, 'sem_permissao');
    gravar(b, t, data, corpo as PlanoEnviado, u);
    return detalhe(b, t, data, u);
  }
  if (metodo === 'POST' && rota[3]) {
    exigir('planejamento:comentar');
    const { texto, pedeAjuste } = corpo as { texto: string; pedeAjuste: boolean };
    const plano = planoDe(b, t, data);
    if (!plano) throw new Falha(409, 'sem_plano');
    exigirValido(texto.trim() && texto.trim().length <= TAMANHO);
    plano.comentarios.push({
      texto: texto.trim(),
      pedeAjuste: !!pedeAjuste,
      por: u.nome,
      em: new Date().toISOString(),
    });
    if (pedeAjuste) plano.situacao = 'AJUSTE_SOLICITADO';
    avisar(
      b,
      (x) => daAula(x.cargo) && alcancaAula(b, t, data, x, 'planejamento:editar'),
      {
        tipo: 'PLANEJAMENTO',
        texto: pedeAjuste ? 'PLANO_AJUSTE' : 'PLANO_COMENTARIO',
        dados: { turma: t.nome, data },
        rota: `/planejamento/${t.id}/${data}`,
      },
      u,
    );
    return detalhe(b, t, data, u);
  }
  return undefined;
}
