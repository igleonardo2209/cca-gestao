import {
  AlunoEmRisco,
  Aniversariante,
  Atividade,
  DadosGraficos,
  MOTIVOS,
  Painel,
  Periodo,
  PERIODOS,
  Ponto,
  PreferenciasPainel,
  TAMANHOS,
} from '../app/features/painel/modelos';
import { hojeIso, somarDias } from '../app/shared/formatos';
import { proximosEventos } from './calendario';
import { comunicadosVisiveis, lerResumo } from './comunicados';
import { arredondar } from './calculo-notas';
import { AlunoGravado, Banco, permissoesDe, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { frequenciaNoAno, naData } from './frequencia';
import { alunosDe, atencaoNoLivro, painelDeNotas } from './notas';
import { TurmaGravada, alunosVisiveis, resumoDaTurma, turmasVisiveis } from './turmas';

const ATIVIDADES = 8;
const MAX_ITENS = 40;
const ativas = (turmas: TurmaGravada[]) => turmas.filter((t) => t.situacao === 'ATIVA');
const nomeDe = (b: Banco, id: number) => b.equipe.find((c) => c.id === id)!.nome;
const media = (v: number[]) =>
  v.length ? arredondar(v.reduce((s, x) => s + x, 0) / v.length) : null;

// ───────────── Alunos em risco ─────────────

export function emRisco(b: Banco, turmas: TurmaGravada[]): AlunoEmRisco[] {
  return ativas(turmas)
    .flatMap((t) =>
      alunosDe(b, t).map(({ id, codigo, nome }): AlunoEmRisco => {
        const frequencia = frequenciaNoAno(b, id, t.idioma);
        const nota = t.avaliacao ? atencaoNoLivro(b, t, id) : null;
        const tem = {
          // Quem termina o livro em recuperação é reprovado.
          REPROVACAO: nota?.situacao === 'EM_RECUPERACAO',
          MEDIA: nota?.media != null && nota.media < t.avaliacao!.mediaMinima,
          FREQUENCIA: frequencia.alerta,
          BAIXO: (nota?.baixas ?? 0) > 1,
          PENDENTES: (nota?.pendentes ?? 0) > 0,
        };
        return {
          alunoId: id,
          codigo,
          nome,
          turmaId: t.id,
          turma: t.nome,
          idioma: t.idioma,
          professor: nomeDe(b, t.professorId),
          media: nota?.media ?? null,
          frequencia: frequencia.percentual,
          motivos: MOTIVOS.filter((m) => tem[m]),
          baixas: nota?.baixas ?? 0,
          pendentes: nota?.pendentes ?? 0,
        };
      }),
    )
    .filter((a) => a.motivos.length)
    .sort(
      (x, y) =>
        MOTIVOS.indexOf(x.motivos[0]) - MOTIVOS.indexOf(y.motivos[0]) ||
        y.motivos.length - x.motivos.length ||
        x.nome.localeCompare(y.nome, 'pt-BR'),
    );
}

// ───────────── Aniversariantes ─────────────

/** Quem faz 29 de fevereiro é lembrado no dia 28 nos anos comuns. */
function fazHoje(nascimento: string): boolean {
  const hoje = hojeIso();
  const dia = nascimento.slice(5);
  const comum = new Date(Date.UTC(Number(hoje.slice(0, 4)), 1, 29)).getUTCMonth() !== 1;
  return hoje.slice(5) === (dia === '02-29' && comum ? '02-28' : dia);
}
/** Cada tipo de pessoa só aparece para quem já pode ver o cadastro dela. */
function aniversariantes(b: Banco, u: UsuarioSimulado, mes: number): Aniversariante[] {
  const doMes = (nascimento: string) => Number(nascimento.slice(5, 7)) === mes;
  const alunos = alunosVisiveis(b, u).filter((a) => a.situacao === 'ATIVO');
  const turmas = ativas(turmasVisiveis(b, u));
  return [
    ...alunos.map((a) => ({
      ...a,
      tipo: 'alunos' as const,
      grupos: turmas
        .filter((t) => t.vinculos.some((v) => v.alunoId === a.id && !v.fim))
        .map((t) => t.nome),
    })),
    ...b.equipe
      .filter((c) => c.ativo && `${c.tipo}:ver` in permissoesDe(b, u))
      .map((c) => ({ ...c, grupos: c.setor ? [c.setor] : [] })),
  ]
    .filter((p) => p.nascimento && doMes(p.nascimento))
    .map(({ id, tipo, nome, nascimento, grupos }) => ({
      id,
      tipo,
      nome,
      dia: Number(nascimento.slice(8)),
      grupos,
      hoje: fazHoje(nascimento),
    }))
    .sort((x, y) => x.dia - y.dia || x.nome.localeCompare(y.nome, 'pt-BR'));
}

// ───────────── Página ─────────────

function atividades(b: Banco, u: UsuarioSimulado, turmas: TurmaGravada[]): Atividade[] {
  const alunos = permissoesDe(b, u)['alunos:ver'] === 'TODOS' ? b.alunos : [];
  return [
    ...alunos.flatMap((a) =>
      a.movimentos.map((m) => ({ ...m, alvo: a.nome, rota: ['/alunos', a.id] })),
    ),
    ...turmas.flatMap((t) =>
      t.movimentos.map((m) => ({ ...m, alvo: t.nome, rota: ['/turmas', t.id] })),
    ),
    ...b.aulas.flatMap(({ turmaId, data, em, por }) =>
      turmas
        .filter((t) => t.id === turmaId)
        .map((t) => ({
          tipo: 'AULA',
          dados: { data },
          em,
          por,
          alvo: t.nome,
          rota: ['/frequencia', t.id, data],
        })),
    ),
  ]
    .sort((x, y) => y.em.localeCompare(x.em))
    .slice(0, ATIVIDADES);
}

function painel(b: Banco, u: UsuarioSimulado): Painel {
  const visiveis = turmasVisiveis(b, u);
  const turmas = ativas(visiveis);
  const alunos = alunosVisiveis(b, u);
  const fimDoMes = somarDias(`${hojeIso().slice(0, 7)}-01`, -1);
  const n = (s: AlunoGravado['situacao']) => alunos.filter((a) => a.situacao === s).length;
  return {
    preferencias: u.painel ?? null,
    numeros: {
      ativos: n('ATIVO'),
      inativos: n('INATIVO'),
      desistentes: n('DESISTENTE'),
      turmas: turmas.length,
      emRisco: new Set(emRisco(b, turmas).map((a) => a.alunoId)).size,
      mesPassado: {
        ativos: alunos.filter((a) => ativoEm(a, fimDoMes)).length,
        turmas: visiveis.filter((t) => turmaAtivaEm(t, fimDoMes)).length,
      },
    },
    lotacao: turmas
      .map((t) => resumoDaTurma(b, t))
      .flatMap(({ id, nome, emoji, alunoIds, capacidade, lotacao }) =>
        lotacao === 'LIVRE'
          ? []
          : [{ id, nome, emoji, alunos: alunoIds.length, capacidade, lotacao }],
      )
      .sort((x, y) => y.alunos / y.capacidade - x.alunos / x.capacidade),
    aniversariantes: aniversariantes(b, u, Number(hojeIso().slice(5, 7))),
    atividades: atividades(b, u, visiveis),
    eventos: proximosEventos(b, u),
    diasEventos: b.parametros.diasEventos,
    comunicados: comunicadosVisiveis(b, u)
      .map((c) => lerResumo(c, u))
      .filter((c) => !c.agendado)
      .slice(0, 4),
    turmas: turmas.map(({ id, nome, idioma, professorId }) => ({
      id,
      nome,
      idioma,
      professorId,
      professor: nomeDe(b, professorId),
    })),
  };
}

// ───────────── Gráficos ─────────────

function inicioDo(periodo: Periodo, hoje: string): string {
  if (periodo === 'ano') return `${hoje.slice(0, 4)}-01-01`;
  if (periodo === '180') {
    const [ano, mes] = hoje.split('-').map(Number);
    return new Date(Date.UTC(ano, mes - 6, 1)).toISOString().slice(0, 10);
  }
  if (periodo === '365') return `${Number(hoje.slice(0, 4)) - 1}${hoje.slice(4, 7)}-01`;
  return somarDias(hoje, 1 - Number(periodo));
}
/** Intervalos de uma semana (de segunda a domingo) ou de um mês, cortados no período. */
function intervalos(de: string, ate: string, mensal: boolean): { de: string; ate: string }[] {
  const lista: { de: string; ate: string }[] = [];
  for (let d = de; d <= ate; d = somarDias(lista.at(-1)!.ate, 1)) {
    const data = new Date(`${d}T00:00:00Z`);
    const fim = mensal
      ? new Date(Date.UTC(data.getUTCFullYear(), data.getUTCMonth() + 1, 0))
          .toISOString()
          .slice(0, 10)
      : somarDias(d, (7 - data.getUTCDay()) % 7);
    lista.push({ de: d, ate: fim < ate ? fim : ate });
  }
  return lista;
}

const MUDANCAS: Record<string, boolean> = { RETORNO: true, INATIVACAO: false, DESISTENCIA: false };
/** Situação do cadastro no fim de um dia, refeita a partir do histórico. */
function ativoEm(a: AlunoGravado, data: string): boolean {
  if (a.entrada > data) return false;
  const mudancas = a.movimentos.filter((m) => m.tipo in MUDANCAS);
  const antes = mudancas.filter((m) => hojeIso(new Date(m.em)) <= data).at(-1);
  if (antes) return MUDANCAS[antes.tipo];
  return mudancas.length ? !MUDANCAS[mudancas[0].tipo] : a.situacao === 'ATIVO';
}

function turmaAtivaEm(t: TurmaGravada, data: string): boolean {
  if ((t.anteriores[0] ?? t).cicloInicio > data) return false;
  const fim = t.movimentos.find((m) => m.tipo === 'ENCERRAMENTO');
  return fim ? hojeIso(new Date(fim.em)) > data : t.situacao === 'ATIVA';
}

function graficos(b: Banco, u: UsuarioSimulado, q: URLSearchParams): DadosGraficos {
  const periodo = (q.get('periodo') ?? '180') as Periodo;
  exigirValido(PERIODOS.includes(periodo));
  const [idioma, turma, professor] = ['idioma', 'turma', 'professor'].map((c) => q.get(c) ?? '');
  const filtradas = turmasVisiveis(b, u).filter(
    (t) =>
      (!idioma || t.idioma === idioma) &&
      (!turma || t.id === Number(turma)) &&
      (!professor || t.professorId === Number(professor)),
  );
  const turmas = ativas(filtradas);
  const ids = new Set(filtradas.map((t) => t.id));
  // Sem filtro, a escola toda vem do cadastro: inclui quem ainda não tem turma.
  const escola = !idioma && !turma && !professor && permissoesDe(b, u)['alunos:ver'] === 'TODOS';

  const hoje = hojeIso();
  const de = inicioDo(periodo, hoje);
  const mensal = periodo === '180' || periodo === 'ano' || periodo === '365';
  const partes = intervalos(de, hoje, mensal);

  const porIdioma = new Map<string, Set<number>>();
  const contar = (nome: string, id: number) =>
    porIdioma.set(nome, (porIdioma.get(nome) ?? new Set()).add(id));
  if (escola)
    b.alunos
      .filter((a) => a.situacao === 'ATIVO')
      .forEach((a) =>
        a.percursos.filter((p) => p.situacao === 'EM_CURSO').forEach((p) => contar(p.idioma, a.id)),
      );
  else turmas.forEach((t) => alunosDe(b, t).forEach((a) => contar(t.idioma, a.id)));

  const resumos = turmas.map((t) => resumoDaTurma(b, t));
  const porCriterio = new Map<string, number[]>();
  for (const t of turmas.filter((x) => x.avaliacao))
    for (const a of alunosDe(b, t))
      for (const c of atencaoNoLivro(b, t, a.id).criterios)
        porCriterio.set(c.nome, [...(porCriterio.get(c.nome) ?? []), c.percentual]);
  const resultados = b.resultados.filter(
    (r) => ids.has(r.turmaId) && hojeIso(new Date(r.em)) >= de,
  );
  const minimas = new Set(turmas.flatMap((t) => (t.avaliacao ? [t.avaliacao.mediaMinima] : [])));
  const maiorPrimeiro = (p: Ponto[]) => p.sort((x, y) => y.valor! - x.valor!);

  const frequencia = partes.map((p) => {
    const chamadas = b.aulas
      .filter((a) => ids.has(a.turmaId) && a.data >= p.de && a.data <= p.ate)
      .flatMap((a) => a.presencas);
    const presentes = chamadas.filter((c) => c.situacao === 'PRESENTE').length;
    const faltas = chamadas.filter((c) => c.situacao === 'AUSENTE').length;
    const base = presentes + faltas;
    return { nome: p.de, valor: base ? (presentes / base) * 100 : null };
  });
  const primeira = frequencia.findIndex((p) => p.valor !== null);

  return {
    intervalo: mensal ? 'mes' : 'semana',
    limiteFrequencia: b.parametros.alertaFrequencia,
    mediaMinima: minimas.size === 1 ? [...minimas][0] : null,
    series: {
      idiomas: maiorPrimeiro(
        [...porIdioma].map(([nome, a]) => ({
          nome,
          valor: a.size,
          ...(escola && { chave: nome }),
        })),
      ),
      turmas: maiorPrimeiro(
        resumos.map((t) => ({ nome: t.nome, valor: t.alunoIds.length, chave: String(t.id) })),
      ),
      ocupacao: maiorPrimeiro(
        resumos.map((t) => ({
          nome: t.nome,
          valor: (t.alunoIds.length / t.capacidade) * 100,
          chave: String(t.id),
        })),
      ),
      medias: maiorPrimeiro(
        painelDeNotas(b, turmas)
          .turmas.filter((t) => t.media !== null && !t.chave.includes('-'))
          .map((t) => ({ nome: t.nome, valor: t.media, chave: t.chave })),
      ),
      desempenho: maiorPrimeiro([...porCriterio].map(([nome, v]) => ({ nome, valor: media(v) }))),
      aprovacao: resultados.length
        ? ['APROVADO', 'REPROVADO'].map((nome) => ({
            nome,
            valor: resultados.filter((r) => r.resultado === nome).length,
          }))
        : [],
      frequencia: primeira < 0 ? [] : frequencia.slice(primeira),
      evolucao: partes.map((p) => ({
        nome: p.de,
        valor: escola
          ? b.alunos.filter((a) => ativoEm(a, p.ate)).length
          : new Set(filtradas.flatMap((t) => naData(t, p.ate))).size,
      })),
    },
  };
}

function conferir(p: PreferenciasPainel): PreferenciasPainel {
  const unicos = (v: string[]) => new Set(v).size === v.length && v.length <= MAX_ITENS;
  exigirValido(Array.isArray(p?.itens) && Array.isArray(p.atalhos));
  exigirValido(unicos(p.itens.map((i) => i.id)) && unicos(p.atalhos));
  exigirValido(p.itens.every((i) => /^\w{1,40}$/.test(i.id) && TAMANHOS.includes(i.tamanho)));
  exigirValido(p.atalhos.every((a) => /^\w{1,40}$/.test(a)));
  return {
    itens: p.itens.map(({ id, tamanho }) => ({ id, tamanho })),
    atalhos: [...p.atalhos],
  };
}

export function rotasPainel(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const [caminho, busca] = url.split('?');
  const q = new URLSearchParams(busca);
  switch (`${metodo} ${caminho}`) {
    case 'GET /api/painel':
      exigir('dashboard:ver');
      return painel(b, u);
    case 'GET /api/painel/graficos':
      exigir('dashboard:ver');
      return graficos(b, u, q);
    case 'PUT /api/painel/preferencias':
      return (u.painel = conferir(corpo as PreferenciasPainel));
    case 'DELETE /api/painel/preferencias':
      delete u.painel;
      return {};
    case 'GET /api/riscos': {
      exigir('avaliacoes:ver');
      exigir('frequencia:ver');
      const [aluno, turma] = [q.get('aluno'), q.get('turma')];
      return emRisco(b, turmasVisiveis(b, u)).filter(
        (a) => (!aluno || a.alunoId === Number(aluno)) && (!turma || a.turmaId === Number(turma)),
      );
    }
    case 'GET /api/aniversariantes': {
      exigir('dashboard:ver');
      const mes = Number(q.get('mes'));
      if (!Number.isInteger(mes) || mes < 1 || mes > 12) throw new Falha(400, 'dados_invalidos');
      return aniversariantes(b, u, mes);
    }
  }
  return undefined;
}
