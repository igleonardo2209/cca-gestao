import { identificacao } from '../app/features/usuarios/modelos';
import { fotoDe } from './fotos';
import {
  Aula,
  AulaEnviada,
  AulaPrevista,
  AulasDaTurma,
  ConteudoAula,
  Correcao,
  FrequenciaIdioma,
  MinhasAulas,
  PainelFrequencia,
  Presenca,
  PresencaEnviada,
  SITUACOES,
  Totais,
} from '../app/features/frequencia/modelos';
import { dataValida, hojeIso, somarDias } from '../app/shared/formatos';
import { diaSemAula } from './calendario';
import { Banco, permissoesDe, UsuarioSimulado } from './dados';
import { avisar, comPermissao, darBaixa, retirarAvisos } from './avisar';
import { exigirValido, Falha } from './falha';
import { lerPaginas, paginasNaAula } from './paginas';
import { type EntregaEnviada, temTarefa } from '../app/features/frequencia/tarefas';
import { MAX_PAGINAS } from '../app/features/andamento/modelos';
import { conferirTarefa, tarefaAnterior, tarefasDaTurma, travaDaTarefa } from './tarefas';
import { cicloNaData, diaLetivo } from './regras-turma';
import { encontrosDoProfessor } from './clube';
import { reposicoesCom, soltarReposicoes } from './reposicoes';
import { cartaoDaTurma, anotar, daTurma, TurmaGravada, turmasVisiveis } from './turmas';

export interface AulaGravada extends ConteudoAula {
  turmaId: number;
  /** Livro em que a turma estava (`TurmaGravada.ciclo`). */
  ciclo: number;
  data: string;
  presencas: PresencaEnviada[];
  /** Conferência da `tarefa` desta aula, feita na aula seguinte. */
  entregas: EntregaEnviada[];
  por: string;
  em: string;
}
export interface CorrecaoGravada {
  id: number;
  turmaId: number;
  data: string;
  mudancas: { alunoId: number; de: Presenca; para: Presenca; justificativa: string }[];
  motivo: string;
  situacao: 'PENDENTE' | 'APROVADA' | 'RECUSADA';
  por: string;
  em: string;
  decididaPor: string | null;
}

/** Até quantos dias atrás uma aula sem chamada é lembrada ao professor. */
const DIAS_SEM_REGISTRO = 7;
const DIAS_A_FRENTE = 14;

const diaDaSemana = (data: string) => new Date(`${data}T00:00:00Z`).getUTCDay();
export const aulasNoDia = (t: TurmaGravada, data: string) =>
  data.slice(0, 4) >= String(t.ano) ? t.horarios.filter((h) => h.dia === diaDaSemana(data)) : [];
export const substituicaoEm = (t: TurmaGravada, data: string) =>
  t.substituicoes.find((s) => s.inicio <= data && s.fim >= data);

// ───────────── Totais ─────────────

export function totais(b: Banco, situacoes: Presenca[]): Totais {
  const n = (s: Presenca) => situacoes.filter((x) => x === s).length;
  const [presencas, faltas, justificadas] = SITUACOES.map(n);
  const base = presencas + faltas;
  const percentual = base ? (presencas / base) * 100 : null;
  return {
    presencas,
    faltas,
    justificadas,
    percentual,
    alerta: percentual !== null && percentual < b.parametros.alertaFrequencia,
  };
}

/**
 * O que conta para a frequência: a falta reposta vale presença (D66). A chamada guardada não muda.
 * Sem aluno, todos os daquelas aulas.
 */
export function situacoesDe(b: Banco, aulas: AulaGravada[], alunoId?: number): Presenca[] {
  const chave = (turmaId: number, data: string, aluno: number) => `${turmaId} ${data} ${aluno}`;
  const repostas = new Set(
    b.reposicoes
      .filter((r) => r.situacao === 'FEITA')
      .map((r) => chave(r.turmaId, r.dataFalta, r.alunoId)),
  );
  return aulas.flatMap((a) =>
    a.presencas
      .filter((p) => alunoId === undefined || p.alunoId === alunoId)
      .map((p) => (repostas.has(chave(a.turmaId, a.data, p.alunoId)) ? 'PRESENTE' : p.situacao)),
  );
}

const doPeriodo = (ano: number) => [`${ano}-01-01`, `${ano}-12-31`] as const;

/** A frequência é do aluno no idioma: quem troca de turma leva a sua. */
export function frequenciaNoPeriodo(
  b: Banco,
  alunoId: number,
  idioma: string,
  de: string,
  ate: string,
): Totais {
  const turmas = new Set(b.turmas.filter((t) => t.idioma === idioma).map((t) => t.id));
  return totais(
    b,
    situacoesDe(
      b,
      b.aulas.filter((a) => turmas.has(a.turmaId) && a.data >= de && a.data <= ate),
      alunoId,
    ),
  );
}
/** Só as aulas de um livro, mesmo que ele passe de um ano para o outro. */
export const noLivro = (b: Banco, livros: TurmaGravada[], alunoId: number): Totais =>
  totais(
    b,
    situacoesDe(
      b,
      b.aulas.filter((a) => livros.some((t) => t.id === a.turmaId && t.ciclo === a.ciclo)),
      alunoId,
    ),
  );

/** A mesma conta do módulo de frequência: o idioma todo, no ano corrente. */
export const frequenciaNoAno = (b: Banco, alunoId: number, idioma: string): Totais =>
  frequenciaNoPeriodo(b, alunoId, idioma, ...doPeriodo(new Date().getFullYear()));

/** Totais do ano corrente. O professor só recebe os idiomas em que dá aula ao aluno. */
export function frequenciaDoAluno(b: Banco, alunoId: number): FrequenciaIdioma[] {
  const u = b.usuarios.find((x) => identificacao(x) === b.sessao)!;
  const [de] = doPeriodo(new Date().getFullYear());
  const idiomas = new Set(
    turmasVisiveis(b, u)
      .filter((t) => t.vinculos.some((v) => v.alunoId === alunoId && (!v.fim || v.fim >= de)))
      .map((t) => t.idioma),
  );
  return [...idiomas].map((idioma) => ({ idioma, ...frequenciaNoAno(b, alunoId, idioma) }));
}

/** Sem período, mostra o ano corrente. */
function painel(b: Banco, turmas: TurmaGravada[], inicio?: string, fim?: string): PainelFrequencia {
  const [primeiro, ultimo] = doPeriodo(new Date().getFullYear());
  // Com só uma ponta informada, a outra fica aberta.
  const de = inicio ?? (fim ? '' : primeiro);
  const ate = fim ?? (inicio ? '9' : ultimo);
  const ativas = turmas.filter((t) => t.situacao === 'ATIVA');
  const alunos = ativas.flatMap((t) =>
    t.vinculos
      .filter((v) => !v.fim)
      .map((v) => {
        const { id, codigo, nome } = b.alunos.find((a) => a.id === v.alunoId)!;
        return {
          id,
          codigo,
          nome,
          turmaId: t.id,
          turma: t.nome,
          idioma: t.idioma,
          ...frequenciaNoPeriodo(b, id, t.idioma, de, ate),
        };
      }),
  );
  return {
    limite: b.parametros.alertaFrequencia,
    alunos,
    turmas: ativas.map((t) => {
      const aulas = b.aulas.filter((a) => a.turmaId === t.id && a.data >= de && a.data <= ate);
      return {
        ...cartaoDaTurma(b, t),
        aulas: aulas.length,
        emAlerta: alunos.filter((a) => a.turmaId === t.id && a.alerta).length,
        ...totais(b, situacoesDe(b, aulas)),
      };
    }),
  };
}

// ───────────── Aulas do professor ─────────────

function minhasAulas(b: Banco, u: UsuarioSimulado): MinhasAulas {
  const agora = new Date();
  const hoje = hojeIso(agora);
  const hora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
  const turmas = turmasVisiveis(b, u).filter((t) => t.situacao === 'ATIVA');
  const previstas = (data: string): AulaPrevista[] =>
    turmas
      .filter((t) => {
        const s = substituicaoEm(t, data);
        // Terminada a substituição, o substituto não vê mais a turma: a pendência volta ao titular.
        return (s && s.fim >= hoje ? s.substitutoId : t.professorId) === u.colaboradorId;
      })
      .filter((t) => diaLetivo(b, data) && !diaSemAula(b, t, data))
      .filter((t) => !b.aulas.some((a) => a.turmaId === t.id && a.data === data))
      .flatMap((t) => {
        const horarios = aulasNoDia(t, data).sort((x, y) => x.inicio.localeCompare(y.inicio));
        const alunos = naData(t, data).length;
        if (!horarios.length || !alunos) return [];
        return [
          {
            turmaId: t.id,
            turma: t.nome,
            livro: b.livros.find((l) => l.id === t.livroId)!.nome,
            data,
            // Duas aulas da turma no mesmo dia são uma chamada só.
            inicio: horarios[0].inicio,
            fim: horarios.at(-1)!.fim,
            alunos,
            planejada: b.planos.some((p) => p.turmaId === t.id && p.data === data),
            substituindo: t.professorId !== u.colaboradorId,
          },
        ];
      })
      .sort((x, y) => x.inicio.localeCompare(y.inicio));

  const deHoje = previstas(hoje);
  let proxima = deHoje.find((a) => a.fim > hora);
  for (let i = 1; !proxima && i <= DIAS_A_FRENTE; i++) proxima = previstas(somarDias(hoje, i))[0];
  const semRegistro = deHoje.filter((a) => a.fim <= hora);
  for (let i = 1; i <= DIAS_SEM_REGISTRO; i++) semRegistro.push(...previstas(somarDias(hoje, -i)));
  return {
    proxima: proxima
      ? { ...proxima, agora: proxima.data === hoje && proxima.inicio <= hora }
      : null,
    semRegistro,
    reposicoes: reposicoesCom(b, u),
    clube: encontrosDoProfessor(b, u, hora, DIAS_SEM_REGISTRO),
  };
}

// ───────────── Uma aula ─────────────

/** Quem estava na turma no dia. Quem saiu naquela data já não entra. */
export const naData = (t: TurmaGravada, data: string) => [
  ...new Set(
    t.vinculos.filter((v) => v.inicio <= data && (!v.fim || v.fim > data)).map((v) => v.alunoId),
  ),
];

/** Titular, em qualquer data; substituto, só no período dele; direção, sempre. */
export function alcancaAula(
  b: Banco,
  t: TurmaGravada,
  data: string,
  u: UsuarioSimulado,
  permissao: string,
): boolean {
  const escopo = permissoesDe(b, u)[permissao];
  return (
    t.situacao === 'ATIVA' &&
    (escopo === 'TODOS' ||
      (!!escopo &&
        (t.professorId === u.colaboradorId ||
          t.substituicoes.some(
            (s) => s.substitutoId === u.colaboradorId && s.inicio <= data && s.fim >= data,
          ))))
  );
}

const podeRegistrar = (b: Banco, t: TurmaGravada, data: string, u: UsuarioSimulado) =>
  alcancaAula(b, t, data, u, 'chamada:registrar');

const podeJustificar = (b: Banco, t: TurmaGravada, u: UsuarioSimulado): boolean => {
  const escopo = permissoesDe(b, u)['faltas:justificar'];
  return escopo === 'TODOS' || (!!escopo && daTurma(t, u));
};

function lerCorrecao(b: Banco, c: CorrecaoGravada): Correcao {
  return {
    ...c,
    turma: b.turmas.find((t) => t.id === c.turmaId)!.nome,
    mudancas: c.mudancas.map(({ alunoId, ...m }) => ({
      ...m,
      aluno: b.alunos.find((a) => a.id === alunoId)!.nome,
    })),
  };
}

/** A unidade da última tarefa do livro: a turma costuma continuar nela. */
const ultimaUnidade = (b: Banco, t: TurmaGravada, data: string): number | null =>
  b.aulas
    .filter(
      (a) => a.turmaId === t.id && a.ciclo === t.ciclo && a.data < data && a.tarefaUnidade !== null,
    )
    .sort((x, y) => x.data.localeCompare(y.data))
    .at(-1)?.tarefaUnidade ?? null;

/** Marcada ou feita. A que o aluno perdeu não aparece: a falta voltou a ficar em aberto. */
function reposicaoDe(b: Banco, turmaId: number, data: string, alunoId: number) {
  const r = b.reposicoes.find(
    (x) =>
      x.turmaId === turmaId &&
      x.dataFalta === data &&
      x.alunoId === alunoId &&
      x.situacao !== 'FALTOU',
  );
  return r ? { data: r.data, feita: r.situacao === 'FEITA' } : null;
}

function detalhe(b: Banco, t: TurmaGravada, data: string, u: UsuarioSimulado): Aula {
  const a = b.aulas.find((x) => x.turmaId === t.id && x.data === data);
  const plano =
    'planejamento:ver' in permissoesDe(b, u) &&
    b.planos.find((p) => p.turmaId === t.id && p.data === data);
  const ids = a ? a.presencas.map((p) => p.alunoId) : naData(t, data);
  return {
    turmaId: t.id,
    turma: t.nome,
    livro: b.livros.find((l) => l.id === cicloNaData(t, data).livroId)!.nome,
    horarios: t.horarios,
    data,
    registro: a ? { por: a.por, em: a.em } : null,
    futura: data > hojeIso(),
    foraDoDia: !aulasNoDia(t, data).length,
    podeRegistrar: podeRegistrar(b, t, data, u),
    podeJustificar: t.situacao === 'ATIVA' && podeJustificar(b, t, u),
    podeAprovar: t.situacao === 'ATIVA' && 'chamada:aprovar' in permissoesDe(b, u),
    planejado: plano
      ? {
          conteudo: plano.conteudo,
          objetivos: plano.objetivos,
          atividades: plano.atividades,
          material: plano.material,
        }
      : null,
    livroPaginas: paginasNaAula(b, cicloNaData(t, data), data),
    podePlanejar: alcancaAula(b, t, data, u, 'planejamento:editar'),
    conteudo: a?.conteudo ?? '',
    atividades: a?.atividades ?? '',
    observacao: a?.observacao ?? '',
    tarefa: a?.tarefa ?? '',
    tarefaPaginas: a?.tarefaPaginas ?? null,
    tarefaUnidade:
      a && temTarefa(a) ? a.tarefaUnidade : ultimaUnidade(b, cicloNaData(t, data), data),
    unidades: cicloNaData(t, data).avaliacao?.unidades ?? null,
    tarefaAnterior: tarefaAnterior(b, t, data, ids, podeRegistrar(b, t, data, u), u),
    paginas: a?.paginas ?? null,
    alunos: ids
      .map((alunoId) => {
        const { id, codigo, nome } = b.alunos.find((x) => x.id === alunoId)!;
        const p = a?.presencas.find((x) => x.alunoId === alunoId);
        return {
          id,
          foto: fotoDe(b, 'alunos', id),
          codigo,
          nome,
          situacao: p?.situacao ?? null,
          justificativa: p?.justificativa ?? '',
          reposicao: reposicaoDe(b, t.id, data, id),
        };
      })
      .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR')),
    correcoes: b.correcoes
      .filter((c) => c.turmaId === t.id && c.data === data)
      .map((c) => lerCorrecao(b, c))
      .reverse(),
  };
}

/** Só a falta justificada guarda texto, e nela ele é obrigatório. */
function conferirPresenca(p: PresencaEnviada): PresencaEnviada {
  const justificativa = p.situacao === 'JUSTIFICADO' ? p.justificativa.trim() : '';
  exigirValido(
    SITUACOES.includes(p.situacao) && (p.situacao !== 'JUSTIFICADO' || justificativa !== ''),
  );
  return { alunoId: p.alunoId, situacao: p.situacao, justificativa };
}
const MAX_TAREFA = 500;
type Tarefa = Pick<ConteudoAula, 'tarefa' | 'tarefaPaginas' | 'tarefaUnidade'>;
/** `atual` é a aula já registrada: tarefa de antes da escolha de unidade pode continuar sem ela. */
function lerTarefa(t: TurmaGravada, e: ConteudoAula, atual?: AulaGravada): Tarefa {
  const tarefa = e.tarefa.trim();
  const { tarefaPaginas: p, tarefaUnidade: n } = e;
  exigirValido(tarefa.length <= MAX_TAREFA);
  if (!temTarefa({ tarefa, tarefaPaginas: p }))
    return { tarefa, tarefaPaginas: null, tarefaUnidade: null };
  const pagina = (v: number) => Number.isInteger(v) && v >= 1 && v <= MAX_PAGINAS;
  exigirValido(!p || (pagina(p.de) && pagina(p.ate) && p.ate >= p.de));
  const total = t.avaliacao?.unidades;
  const semUnidade = !!atual && temTarefa(atual) && atual.tarefaUnidade === null;
  exigirValido(!total || (n === null ? semUnidade : Number.isInteger(n) && n >= 1 && n <= total));
  return {
    tarefa,
    tarefaPaginas: p && { de: p.de, ate: p.ate },
    tarefaUnidade: total ? n : null,
  };
}
const lerConteudo = (
  b: Banco,
  t: TurmaGravada,
  e: ConteudoAula,
  atual?: AulaGravada,
): ConteudoAula => ({
  paginas: lerPaginas(b, t, e.paginas),
  conteudo: e.conteudo.trim(),
  atividades: e.atividades.trim(),
  observacao: e.observacao.trim(),
  ...lerTarefa(t, e, atual),
});
function gravarConteudo(
  b: Banco,
  t: TurmaGravada,
  a: AulaGravada,
  e: ConteudoAula,
  u: UsuarioSimulado,
): void {
  const novo = lerConteudo(b, cicloNaData(t, a.data), e, a);
  if (a.entregas.length && novo.tarefaUnidade !== a.tarefaUnidade) {
    // Trocar a unidade leva a tarefa de uma prova para outra: vale a trava das duas pontas.
    const trava = travaDaTarefa(b, t, a, u) ?? travaDaTarefa(b, t, { ...a, ...novo }, u);
    if (trava) throw trava;
  }
  Object.assign(a, novo);
}

function registrar(b: Banco, t: TurmaGravada, data: string, e: AulaEnviada, u: UsuarioSimulado) {
  if (data > hojeIso()) throw new Falha(409, 'aula_futura');
  if (b.aulas.some((a) => a.turmaId === t.id && a.data === data))
    throw new Falha(409, 'aula_registrada');
  const esperados = naData(t, data);
  if (!esperados.length) throw new Falha(409, 'turma_sem_alunos');
  const enviados = new Set(e.presencas.map((p) => p.alunoId));
  // A turma pode ter mudado enquanto a tela estava aberta.
  if (
    enviados.size !== e.presencas.length ||
    enviados.size !== esperados.length ||
    esperados.some((id) => !enviados.has(id))
  )
    throw new Falha(409, 'chamada_desatualizada');
  const livro = cicloNaData(t, data);
  b.aulas.push({
    turmaId: t.id,
    ciclo: livro.ciclo,
    data,
    presencas: e.presencas.map(conferirPresenca),
    entregas: [],
    ...lerConteudo(b, livro, e),
    por: u.nome,
    em: new Date().toISOString(),
  });
}

const semJustificativa = (mudancas: CorrecaoGravada['mudancas']) =>
  mudancas.filter((m) => m.para !== 'JUSTIFICADO').map((m) => m.alunoId);

const pendente = (b: Banco, a: AulaGravada) =>
  b.correcoes.find(
    (c) => c.turmaId === a.turmaId && c.data === a.data && c.situacao === 'PENDENTE',
  );

function aplicar(b: Banco, a: AulaGravada, c: CorrecaoGravada): void {
  soltarReposicoes(b, a, semJustificativa(c.mudancas));
  for (const m of c.mudancas)
    Object.assign(
      a.presencas.find((p) => p.alunoId === m.alunoId)!,
      {
        situacao: m.para,
        justificativa: m.justificativa,
      },
    );
}

/** Quem aprova corrige na hora; o professor deixa um pedido. */
function corrigir(
  b: Banco,
  a: AulaGravada,
  e: { presencas: PresencaEnviada[]; motivo: string },
  u: UsuarioSimulado,
): void {
  if (pendente(b, a)) throw new Falha(409, 'correcao_pendente');
  const mudancas = e.presencas.map(conferirPresenca).flatMap((p) => {
    const atual = a.presencas.find((x) => x.alunoId === p.alunoId);
    exigirValido(atual);
    return atual.situacao === p.situacao && atual.justificativa === p.justificativa
      ? []
      : [
          {
            alunoId: p.alunoId,
            de: atual.situacao,
            para: p.situacao,
            justificativa: p.justificativa,
          },
        ];
  });
  if (!mudancas.length) throw new Falha(409, 'correcao_vazia');
  const aprova = 'chamada:aprovar' in permissoesDe(b, u);
  const c: CorrecaoGravada = {
    id: Math.max(0, ...b.correcoes.map((x) => x.id)) + 1,
    turmaId: a.turmaId,
    data: a.data,
    mudancas,
    motivo: e.motivo.trim(),
    situacao: aprova ? 'APROVADA' : 'PENDENTE',
    por: u.nome,
    em: new Date().toISOString(),
    decididaPor: aprova ? u.nome : null,
  };
  if (aprova) aplicar(b, a, c);
  b.correcoes.push(c);
  if (aprova) return;
  avisar(
    b,
    comPermissao('chamada:aprovar'),
    {
      tipo: 'APROVACAO',
      texto: 'CORRECAO_PEDIDA',
      dados: { nome: u.nome, turma: b.turmas.find((t) => t.id === a.turmaId)!.nome, data: a.data },
      rota: `/frequencia/${a.turmaId}/${a.data}`,
      chaves: [`correcao:${c.id}`],
    },
    u,
  );
}

function decidir(b: Banco, id: number, aprovar: boolean, u: UsuarioSimulado): Correcao {
  const c = b.correcoes.find((x) => x.id === id);
  if (!c) throw new Falha(404, 'nao_encontrado');
  if (c.situacao !== 'PENDENTE') throw new Falha(409, 'correcao_decidida');
  if (aprovar)
    aplicar(
      b,
      b.aulas.find((a) => a.turmaId === c.turmaId && a.data === c.data)!,
      c,
    );
  c.situacao = aprovar ? 'APROVADA' : 'RECUSADA';
  c.decididaPor = u.nome;
  darBaixa(b, `correcao:${c.id}`);
  avisar(
    b,
    (x) => x.nome === c.por,
    {
      tipo: 'REGISTRO',
      texto: aprovar ? 'CORRECAO_APROVADA' : 'CORRECAO_RECUSADA',
      dados: { turma: b.turmas.find((t) => t.id === c.turmaId)!.nome, data: c.data },
      rota: `/frequencia/${c.turmaId}/${c.data}`,
    },
    u,
  );
  return lerCorrecao(b, c);
}

function justificar(b: Banco, a: AulaGravada, alunoId: number, texto: string): void {
  const p = a.presencas.find((x) => x.alunoId === alunoId);
  exigirValido(p && texto.trim());
  if (p.situacao !== 'AUSENTE') throw new Falha(409, 'falta_inexistente');
  if (pendente(b, a)?.mudancas.some((m) => m.alunoId === alunoId))
    throw new Falha(409, 'correcao_pendente');
  Object.assign(p, { situacao: 'JUSTIFICADO', justificativa: texto.trim() });
}

function listar(b: Banco, t: TurmaGravada, u: UsuarioSimulado): AulasDaTurma {
  return {
    id: t.id,
    nome: t.nome,
    horarios: t.horarios,
    podeRegistrar: podeRegistrar(b, t, hojeIso(), u),
    aulas: b.aulas
      .filter((a) => a.turmaId === t.id)
      .sort((x, y) => y.data.localeCompare(x.data))
      .map((a) => {
        const { presencas, faltas, justificadas } = totais(b, situacoesDe(b, [a]));
        return {
          data: a.data,
          presencas,
          faltas,
          justificadas,
          conteudo: a.conteudo,
          tarefa: a.tarefa,
          tarefaPaginas: a.tarefaPaginas,
          tarefaUnidade: a.tarefaUnidade,
          paginas: a.paginas,
          por: a.por,
          correcaoPendente: !!pendente(b, a),
        };
      }),
  };
}

export function rotasFrequencia(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const [caminho, busca] = url.split('?');
  if (caminho === '/api/frequencia' && metodo === 'GET') {
    exigir('frequencia:ver');
    const q = new URLSearchParams(busca);
    return painel(b, turmasVisiveis(b, u), q.get('de') ?? undefined, q.get('ate') ?? undefined);
  }
  if (caminho === '/api/aulas/minhas' && metodo === 'GET') {
    exigir('chamada:registrar');
    return minhasAulas(b, u);
  }
  if (caminho === '/api/correcoes' && metodo === 'GET') {
    exigir('chamada:aprovar');
    return b.correcoes.filter((c) => c.situacao === 'PENDENTE').map((c) => lerCorrecao(b, c));
  }
  const decisao = /^\/api\/correcoes\/(\d+)$/.exec(caminho);
  if (decisao && metodo === 'POST') {
    exigir('chamada:aprovar');
    return decidir(b, Number(decisao[1]), (corpo as { aprovar: boolean }).aprovar, u);
  }

  const tarefas = /^\/api\/turmas\/(\d+)\/tarefas$/.exec(caminho);
  if (tarefas && metodo === 'GET') {
    exigir('frequencia:ver');
    const turma = turmasVisiveis(b, u).find((x) => x.id === Number(tarefas[1]));
    if (!turma) throw new Falha(404, 'nao_encontrado');
    return tarefasDaTurma(b, turma, podeRegistrar(b, turma, hojeIso(), u));
  }

  const rota = /^\/api\/turmas\/(\d+)\/aulas(?:\/([\d-]+)(?:\/(\w+))?)?$/.exec(caminho);
  if (!rota) return undefined;
  exigir('frequencia:ver');
  const t = turmasVisiveis(b, u).find((x) => x.id === Number(rota[1]));
  if (!t) throw new Falha(404, 'nao_encontrado');
  const [, , data, acao] = rota;
  if (!data) return metodo === 'GET' ? listar(b, t, u) : undefined;
  if (
    !dataValida(data) ||
    !(
      (diaLetivo(b, data) && data.slice(0, 4) >= String(t.ano)) ||
      b.aulas.some((a) => a.turmaId === t.id && a.data === data)
    )
  )
    throw new Falha(404, 'nao_encontrado');
  if (metodo === 'GET' && !acao) return detalhe(b, t, data, u);

  if (t.situacao === 'ENCERRADA') throw new Falha(409, 'turma_encerrada');
  const exigirRegistro = () => {
    if (!podeRegistrar(b, t, data, u)) throw new Falha(403, 'sem_permissao');
  };
  if (metodo === 'POST' && !acao) {
    exigirRegistro();
    registrar(b, t, data, corpo as AulaEnviada, u);
    return detalhe(b, t, data, u);
  }
  const a = b.aulas.find((x) => x.turmaId === t.id && x.data === data);
  // A conferência não depende da chamada: o professor faz na ordem que preferir.
  if (metodo === 'PUT' && acao === 'tarefa') {
    exigirRegistro();
    const alunos = a ? a.presencas.map((p) => p.alunoId) : naData(t, data);
    conferirTarefa(b, t, data, alunos, corpo as Parameters<typeof conferirTarefa>[4], u);
    return detalhe(b, t, data, u);
  }
  if (!a) throw new Falha(404, 'nao_encontrado');
  switch (`${metodo} ${acao ?? ''}`) {
    case 'PUT conteudo':
      exigirRegistro();
      gravarConteudo(b, t, a, corpo as ConteudoAula, u);
      break;
    case 'POST justificativas': {
      if (!podeJustificar(b, t, u)) throw new Falha(403, 'sem_permissao');
      const e = corpo as { alunoId: number; texto: string };
      justificar(b, a, e.alunoId, e.texto);
      break;
    }
    case 'POST correcoes':
      if (!('chamada:aprovar' in permissoesDe(b, u))) exigirRegistro();
      corrigir(b, a, corpo as { presencas: PresencaEnviada[]; motivo: string }, u);
      break;
    case 'DELETE ': {
      // Para a aula lançada no dia errado. Fica no histórico da turma.
      exigir('chamada:aprovar');
      const trava = a.entregas.length ? travaDaTarefa(b, t, a, u) : null;
      if (trava) throw trava;
      soltarReposicoes(
        b,
        a,
        a.presencas.map((p) => p.alunoId),
      );
      b.aulas = b.aulas.filter((x) => x !== a);
      b.correcoes
        .filter((c) => c.turmaId === t.id && c.data === data)
        .forEach((c) => retirarAvisos(b, `correcao:${c.id}`));
      b.correcoes = b.correcoes.filter((c) => c.turmaId !== t.id || c.data !== data);
      anotar(t, u.nome, 'AULA_EXCLUIDA', { data });
      break;
    }
    default:
      return undefined;
  }
  return detalhe(b, t, data, u);
}
