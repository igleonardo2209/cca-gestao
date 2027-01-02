import { fotoDe } from './fotos';
import { Passo, Resultado } from '../app/features/ano-letivo/modelos';
import { Avaliacao, Livro, ultimoDoCurso } from '../app/features/materiais/modelos';
import {
  Conflito,
  DadosSubstituicao,
  DadosTurma,
  Formatura,
  Saida,
  Turma,
  TurmaDoAluno,
  TurmaDoProfessor,
  DadosDoCartao,
  TurmaResumo,
} from '../app/features/turmas/modelos';
import { emojiValido, mesmoEmoji } from '../app/features/turmas/emoji';
import { dataValida, hojeIso } from '../app/shared/formatos';
import { Horario, Movimento } from '../app/shared/modelos-pessoa';
import { AlunoGravado, Banco, permissoesDe, UsuarioSimulado } from './dados';
import { avisar, pessoas } from './avisar';
import { exigirValido, Falha } from './falha';
import { chaveDe, cicloNaData, ciclosDe, desdeDe, provaAtual, provasDe } from './regras-turma';

export interface Vinculo {
  alunoId: number;
  inicio: string;
  fim: string | null;
  saida: Saida | null;
  /** Primeira prova obrigatória, a partir de 1. As anteriores são opcionais para quem entrou depois. */
  desde: number;
}
export interface FechamentoGravado {
  finalizada: Passo | null;
  revisada: Passo | null;
  confirmada: Passo | null;
  reaberta: boolean;
  conferir: string[];
  /** Resultado de cada aluno antes da reabertura: só quem mudou tem o livro ajustado. */
  antes: Record<number, Resultado>;
}
/** Um livro que a turma já fechou, como estava no dia. */
export interface CicloGravado {
  ciclo: number;
  livroId: number;
  professorId: number;
  avaliacao: Avaliacao | null;
  fechamento: FechamentoGravado;
  vinculos: Vinculo[];
  cicloInicio: string;
  cicloFim: string;
}
/** A turma é permanente: muda de livro e só encerra no fim do curso. Os campos daqui são do livro atual. */
export interface TurmaGravada extends DadosTurma {
  id: number;
  codigo: string;
  situacao: 'ATIVA' | 'ENCERRADA';
  /** Cópia da avaliação do livro quando a turma começou. Mudar o livro depois não muda a turma. */
  avaliacao: Avaliacao | null;
  vinculos: Vinculo[];
  substituicoes: (DadosSubstituicao & { id: number; titularId: number; por: string })[];
  movimentos: Movimento[];
  fechamento: FechamentoGravado;
  /** Conta os livros da turma, a partir de 1. */
  ciclo: number;
  cicloInicio: string;
  anteriores: CicloGravado[];
  /** Páginas por aula. Continua valendo quando a turma muda de livro. */
  metaPaginas?: number | null;
  /** Só na leitura de um livro anterior (`ciclosDe`). Nunca gravado. */
  passado?: true;
}
export const FECHAMENTO_VAZIO: FechamentoGravado = {
  finalizada: null,
  revisada: null,
  confirmada: null,
  reaberta: false,
  conferir: [],
  antes: {},
};

export const anotar = (
  alvo: { movimentos: Movimento[] },
  por: string,
  tipo: string,
  dados: Record<string, string> = {},
) => alvo.movimentos.push({ tipo, dados, em: new Date().toISOString(), por });

const nomeDe = (b: Banco, id: number) => b.equipe.find((c) => c.id === id)?.nome ?? '–';
const ativos = (t: TurmaGravada) => t.vinculos.filter((v) => !v.fim);
const cruza = (a: Horario, c: Horario) => a.dia === c.dia && a.inicio < c.fim && c.inicio < a.fim;

// ───────────── Leitura ─────────────

/** Turmas ao alcance do usuário. O substituto só enxerga a turma durante o período dele. */
export function turmasVisiveis(b: Banco, u: UsuarioSimulado): TurmaGravada[] {
  if (permissoesDe(b, u)['turmas:ver'] === 'TODOS') return b.turmas;
  return b.turmas.filter((t) => daTurma(t, u));
}
/** Titular, ou substituto hoje. */
export function daTurma(t: TurmaGravada, u: UsuarioSimulado): boolean {
  const hoje = hojeIso();
  return (
    t.professorId === u.colaboradorId ||
    (t.situacao === 'ATIVA' &&
      t.substituicoes.some(
        (s) => s.substitutoId === u.colaboradorId && s.inicio <= hoje && s.fim >= hoje,
      ))
  );
}
export function alunosVisiveis(b: Banco, u: UsuarioSimulado): AlunoGravado[] {
  if (permissoesDe(b, u)['alunos:ver'] === 'TODOS') return b.alunos;
  const ids = new Set(turmasVisiveis(b, u).flatMap((t) => ativos(t).map((v) => v.alunoId)));
  return b.alunos.filter((a) => ids.has(a.id));
}

export const turmasDoAluno = (b: Banco, alunoId: number): TurmaDoAluno[] =>
  b.turmas
    .flatMap((t) =>
      t.vinculos
        .filter((v) => v.alunoId === alunoId)
        .map(({ inicio, fim, saida }) => ({
          id: t.id,
          chave: chaveDe(cicloNaData(t, fim)),
          nome: t.nome,
          idioma: t.idioma,
          livro: b.livros.find((l) => l.id === cicloNaData(t, fim).livroId)!.nome,
          professor: nomeDe(b, cicloNaData(t, fim).professorId),
          ano: t.ano,
          horarios: t.horarios,
          inicio,
          fim,
          saida,
        })),
    )
    .sort((x, y) => (y.fim ?? '9').localeCompare(x.fim ?? '9') || y.inicio.localeCompare(x.inicio));

export function turmasDoProfessor(b: Banco, id: number): TurmaDoProfessor[] {
  const hoje = hojeIso();
  return b.turmas
    .filter((t) => t.situacao === 'ATIVA')
    .flatMap(({ id: turmaId, nome, emoji, horarios, professorId, substituicoes }) => [
      ...(professorId === id ? [{ id: turmaId, nome, emoji, horarios, substituicao: null }] : []),
      ...substituicoes
        .filter((s) => s.substitutoId === id && s.fim >= hoje)
        .map(({ inicio, fim }) => ({
          id: turmaId,
          nome,
          emoji,
          horarios,
          substituicao: { inicio, fim },
        })),
    ]);
}

/** Encerrar não basta: é preciso ter terminado, com alguém aprovado, um livro sem seguinte. */
function formaturaDe(b: Banco, t: TurmaGravada, livro: Livro): Formatura | null {
  if (t.situacao === 'ATIVA') return ultimoDoCurso(livro) ? 'FORMANDA' : null;
  const aprovou = b.resultados.some(
    (r) => r.turmaId === t.id && r.ciclo === t.ciclo && r.resultado === 'APROVADO',
  );
  return aprovou && livro.proximoId === null ? 'FORMADA' : null;
}
export function resumoDaTurma(b: Banco, t: TurmaGravada): TurmaResumo {
  const {
    vinculos: _v,
    substituicoes,
    movimentos: _m,
    fechamento: _f,
    ciclo: _c,
    cicloInicio: _i,
    anteriores: _a,
    metaPaginas: _p,
    avaliacao,
    ...dados
  } = t;
  const livro = b.livros.find((l) => l.id === t.livroId)!;
  const hoje = hojeIso();
  const s = substituicoes.find((x) => x.inicio <= hoje && x.fim >= hoje);
  const alunoIds = ativos(t).map((v) => v.alunoId);
  const cheia = (alunoIds.length / t.capacidade) * 100;
  return {
    ...dados,
    livro: livro.nome,
    nivel: livro.nivel,
    professor: nomeDe(b, t.professorId),
    substituto: s ? { nome: nomeDe(b, s.substitutoId), ate: s.fim } : null,
    alunoIds,
    vagas: Math.max(0, t.capacidade - alunoIds.length),
    lotacao: cheia >= 100 ? 'LOTADA' : cheia >= b.parametros.alertaOcupacao ? 'QUASE' : 'LIVRE',
    semAvaliacao: !avaliacao,
    formatura: formaturaDe(b, t, livro),
  };
}

export function cartaoDaTurma(b: Banco, t: TurmaGravada): DadosDoCartao {
  const { id, nome, emoji, codigo, idioma, livro, nivel, professor, substituto, horarios } =
    resumoDaTurma(b, t);
  return { id, nome, emoji, codigo, idioma, livro, nivel, professor, substituto, horarios };
}

function detalhe(b: Banco, t: TurmaGravada): Turma {
  return {
    ...resumoDaTurma(b, t),
    provas: provasDe(t),
    livros: ciclosDe(t).map((c) => ({
      chave: chaveDe(c),
      livro: b.livros.find((l) => l.id === c.livroId)!.nome,
      atual: !c.passado,
      semAvaliacao: !c.avaliacao,
    })),
    alunos: t.vinculos
      .map(({ alunoId, inicio, fim, saida, desde }) => {
        const { id, codigo, nome } = b.alunos.find((a) => a.id === alunoId)!;
        return { id, foto: fotoDe(b, 'alunos', id), codigo, nome, inicio, fim, saida, desde };
      })
      .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR')),
    substituicoes: t.substituicoes
      .map(({ titularId, ...s }) => ({
        ...s,
        substituto: nomeDe(b, s.substitutoId),
        titular: nomeDe(b, titularId),
      }))
      .sort((x, y) => y.inicio.localeCompare(x.inicio)),
    movimentos: t.movimentos,
  };
}

// ───────────── Conflitos ─────────────

/** Verdadeiro se os horários disponíveis, somados, cobrem a aula inteira. */
function cobre(disponiveis: Horario[], aula: Horario): boolean {
  let ate = aula.inicio;
  for (const d of disponiveis
    .filter((x) => x.dia === aula.dia)
    .sort((x, y) => x.inicio.localeCompare(y.inicio)))
    if (d.inicio <= ate && d.fim > ate) ate = d.fim;
  return ate >= aula.fim;
}
const horas = (h: Horario) => `${h.inicio}–${h.fim}`;

interface Periodo {
  inicio: string;
  fim: string;
}
function conflitosProfessor(
  b: Banco,
  professorId: number,
  horarios: Horario[],
  turmaId: number | null,
  periodo: Periodo | null,
): Conflito[] {
  const p = b.equipe.find((c) => c.id === professorId)!;
  const professor = p.nome;
  // Sem período, vale de hoje em diante: a turma continua de um ano para o outro.
  const de = periodo?.inicio ?? hojeIso();
  const ate = periodo?.fim ?? '9999-12-31';
  const noPeriodo = (x: Periodo) => x.inicio <= ate && x.fim >= de;
  const r: Conflito[] = [];
  for (const t of b.turmas) {
    if (t.id === turmaId || t.situacao !== 'ATIVA') continue;
    const daAula =
      t.professorId === professorId ||
      t.substituicoes.some((s) => s.substitutoId === professorId && noPeriodo(s));
    if (!daAula) continue;
    const choque = horarios.find((h) => t.horarios.some((x) => cruza(h, x)));
    if (choque)
      r.push({
        tipo: 'PROFESSOR_OCUPADO',
        dados: { professor, turma: t.nome, dia: choque.dia, horas: horas(choque) },
      });
  }
  // Sem nenhum horário cadastrado, a disponibilidade é desconhecida e não gera conflito.
  if (p.disponibilidade.length)
    for (const h of horarios.filter((x) => !cobre(p.disponibilidade, x)))
      r.push({ tipo: 'PROFESSOR_INDISPONIVEL', dados: { professor, dia: h.dia, horas: horas(h) } });
  const ausencia = p.ausencias.find(
    (a) => a.tipo !== 'ATRASO' && (periodo || a.tipo !== 'FALTA') && noPeriodo(a),
  );
  if (ausencia)
    r.push({
      tipo: 'PROFESSOR_AUSENTE',
      dados: { professor, inicio: ausencia.inicio, fim: ausencia.fim },
    });
  return r;
}

function conflitosAluno(
  b: Banco,
  alunoId: number,
  horarios: Horario[],
  ignorar: number[],
): Conflito[] {
  const aluno = b.alunos.find((a) => a.id === alunoId)!.nome;
  return b.turmas
    .filter(
      (t) =>
        !ignorar.includes(t.id) &&
        t.situacao === 'ATIVA' &&
        ativos(t).some((v) => v.alunoId === alunoId),
    )
    .flatMap((t) => {
      const choque = horarios.find((h) => t.horarios.some((x) => cruza(h, x)));
      return choque
        ? [
            {
              tipo: 'ALUNO_OCUPADO' as const,
              dados: { aluno, turma: t.nome, dia: choque.dia, horas: horas(choque) },
            },
          ]
        : [];
    });
}

/** Impede por padrão. A direção pode autorizar, e cada tipo dispensado fica no histórico da turma. */
function resolver(
  b: Banco,
  conflitos: Conflito[],
  autorizar: boolean | undefined,
  u: UsuarioSimulado,
): (t: TurmaGravada) => void {
  if (conflitos.length) {
    if (!autorizar) throw new Falha(409, 'conflitos', { conflitos });
    if (!('excecoes:autorizar' in permissoesDe(b, u))) throw new Falha(403, 'sem_permissao');
  }
  return (t) => {
    for (const conflito of new Set(conflitos.map((c) => c.tipo)))
      anotar(t, u.nome, 'EXCECAO', { conflito });
  };
}

// ───────────── Escrita ─────────────

type Enviado<T> = T & { autorizar?: boolean };

/** O titular e quem substitui agora ou nos próximos dias. */
const quemDaAula = (t: TurmaGravada) => [
  t.professorId,
  ...t.substituicoes.filter((s) => s.fim >= hojeIso()).map((s) => s.substitutoId),
];
const avisarTitular = (b: Banco, t: TurmaGravada, u: UsuarioSimulado) =>
  avisar(
    b,
    pessoas(t.professorId),
    {
      tipo: 'REGISTRO',
      texto: 'TITULAR_ENTROU',
      dados: { turma: t.nome },
      rota: `/turmas/${t.id}`,
    },
    u,
  );

function gravar(
  b: Banco,
  e: Enviado<DadosTurma>,
  atual: TurmaGravada | null,
  u: UsuarioSimulado,
): TurmaGravada {
  const d: DadosTurma = {
    nome: e.nome.trim().replace(/\s+/g, ' '),
    emoji: e.emoji.trim(),
    idioma: e.idioma,
    livroId: e.livroId,
    professorId: e.professorId,
    ano: e.ano,
    capacidade: e.capacidade,
    horarios: e.horarios,
  };
  if (atual?.situacao === 'ENCERRADA') throw new Falha(409, 'turma_encerrada');
  const livro = b.livros.find((l) => l.id === d.livroId);
  const professor = b.equipe.find((c) => c.id === d.professorId && c.tipo === 'professores');
  const este = new Date().getFullYear();
  exigirValido(
    d.nome &&
      emojiValido(d.emoji) &&
      livro?.idioma === d.idioma &&
      (livro.disponivel || atual?.livroId === livro.id) &&
      professor?.ativo &&
      (d.ano === atual?.ano || (d.ano >= este && b.anos.some((a) => a.ano === d.ano))) &&
      Number.isInteger(d.capacidade) &&
      d.capacidade > 0 &&
      d.capacidade <= 100 &&
      d.horarios.length &&
      d.horarios.every((h) => h.dia >= 1 && h.dia <= 6 && h.inicio && h.fim > h.inicio),
  );
  if (!professor.idiomas.includes(d.idioma)) throw new Falha(409, 'professor_idioma');
  if (d.horarios.some((h, i) => d.horarios.some((x, j) => i < j && cruza(h, x))))
    throw new Falha(409, 'horarios_sobrepostos');
  if (
    b.turmas.some(
      (t) => t !== atual && t.situacao === 'ATIVA' && t.nome.toLowerCase() === d.nome.toLowerCase(),
    )
  )
    throw new Falha(409, 'turma_repetida');
  // Só quando muda: turmas que já tinham o mesmo emoji continuam podendo ser editadas.
  const mesma =
    d.emoji &&
    d.emoji !== atual?.emoji &&
    b.turmas.find((t) => t !== atual && t.situacao === 'ATIVA' && mesmoEmoji(t.emoji, d.emoji));
  if (mesma) throw new Falha(409, 'emoji_repetido', { turma: mesma.nome });
  if (atual?.vinculos.length && atual.livroId !== d.livroId)
    throw new Falha(409, 'turma_com_alunos');

  const mudou = (chave: keyof DadosTurma) =>
    !atual || JSON.stringify(atual[chave]) !== JSON.stringify(d[chave]);
  const conflitos: Conflito[] = [];
  const horarioMudou = mudou('horarios');
  // Só confere o que mudou: uma exceção já autorizada não volta a cada edição.
  if (horarioMudou || mudou('professorId'))
    conflitos.push(...conflitosProfessor(b, d.professorId, d.horarios, atual?.id ?? null, null));
  if (atual && horarioMudou)
    for (const v of ativos(atual))
      conflitos.push(...conflitosAluno(b, v.alunoId, d.horarios, [atual.id]));
  if (atual && mudou('capacidade') && ativos(atual).length > d.capacidade)
    conflitos.push({ tipo: 'TURMA_LOTADA', dados: { turma: d.nome, capacidade: d.capacidade } });
  const registrar = resolver(b, conflitos, e.autorizar, u);

  if (!atual) {
    const id = b.turmas.length + 1;
    const nova: TurmaGravada = {
      ...d,
      id,
      codigo: `T${String(id).padStart(3, '0')}`,
      situacao: 'ATIVA',
      avaliacao: structuredClone(livro.ativo),
      vinculos: [],
      substituicoes: [],
      movimentos: [],
      ciclo: 1,
      cicloInicio: hojeIso(),
      anteriores: [],
      fechamento: structuredClone(FECHAMENTO_VAZIO),
    };
    anotar(nova, u.nome, 'CADASTRO');
    registrar(nova);
    b.turmas.push(nova);
    avisarTitular(b, nova, u);
    return nova;
  }
  if (mudou('professorId')) {
    anotar(atual, u.nome, 'TITULAR', {
      de: nomeDe(b, atual.professorId),
      para: professor.nome,
    });
    // Quem virou titular não substitui a si mesmo.
    atual.substituicoes = atual.substituicoes.filter(
      (s) => s.substitutoId !== d.professorId || s.fim < hojeIso(),
    );
  }
  if (mudou('horarios')) anotar(atual, u.nome, 'HORARIO');
  if (!mudou('professorId') && !mudou('horarios')) anotar(atual, u.nome, 'ALTERACAO');
  if (mudou('livroId')) atual.avaliacao = structuredClone(livro.ativo);
  const antes = { titular: atual.professorId, trocou: mudou('professorId') };
  const outroHorario = mudou('horarios');
  Object.assign(atual, d);
  registrar(atual);
  if (antes.trocou) {
    avisarTitular(b, atual, u);
    avisar(
      b,
      pessoas(antes.titular),
      {
        tipo: 'REGISTRO',
        texto: 'TITULAR_SAIU',
        dados: { turma: atual.nome, professor: professor.nome },
        rota: null,
      },
      u,
    );
  }
  if (outroHorario)
    avisar(
      b,
      pessoas(...quemDaAula(atual)),
      { tipo: 'HORARIO', texto: 'HORARIO', dados: { turma: atual.nome }, rota: '/horarios' },
      u,
    );
  return atual;
}

/** Alunos que podem entrar: ativos, no mesmo livro e sem turma naquele idioma. */
function candidatos(b: Banco, t: TurmaGravada): AlunoGravado[] {
  const ocupados = new Set(
    b.turmas.filter((x) => x.idioma === t.idioma).flatMap((x) => ativos(x).map((v) => v.alunoId)),
  );
  return b.alunos.filter(
    (a) =>
      a.situacao === 'ATIVO' &&
      !ocupados.has(a.id) &&
      a.percursos.some((p) => p.livroId === t.livroId && p.situacao === 'EM_CURSO'),
  );
}

const lotada = (t: TurmaGravada): Conflito[] =>
  ativos(t).length >= t.capacidade
    ? [{ tipo: 'TURMA_LOTADA', dados: { turma: t.nome, capacidade: t.capacidade } }]
    : [];

function entrar(
  b: Banco,
  t: TurmaGravada,
  alunoId: number,
  autorizar: boolean,
  u: UsuarioSimulado,
) {
  const aluno = candidatos(b, t).find((a) => a.id === alunoId);
  if (!aluno) throw new Falha(409, 'aluno_incompativel');
  const registrar = resolver(
    b,
    [...lotada(t), ...conflitosAluno(b, alunoId, t.horarios, [t.id])],
    autorizar,
    u,
  );
  registrar(t);
  // Quem chega com o livro em andamento não precisa das notas das unidades que não fez.
  t.vinculos.push({
    alunoId,
    inicio: hojeIso(),
    fim: null,
    saida: null,
    desde: provaAtual(b, t),
  });
  anotar(t, u.nome, 'ALUNO_ENTROU', { aluno: aluno.nome });
  anotar(aluno, u.nome, 'TURMA_ENTRADA', { turma: t.nome });
}

function transferir(
  b: Banco,
  origem: TurmaGravada,
  alunoId: number,
  destinoId: number,
  autorizar: boolean,
  u: UsuarioSimulado,
) {
  const destino = b.turmas.find((t) => t.id === destinoId && t.situacao === 'ATIVA');
  const vinculo = ativos(origem).find((v) => v.alunoId === alunoId);
  if (!destino || !vinculo || destino === origem) throw new Falha(404, 'nao_encontrado');
  if (destino.livroId !== origem.livroId) throw new Falha(409, 'aluno_incompativel');
  const registrar = resolver(
    b,
    [...lotada(destino), ...conflitosAluno(b, alunoId, destino.horarios, [origem.id, destino.id])],
    autorizar,
    u,
  );
  registrar(destino);
  Object.assign(vinculo, { fim: hojeIso(), saida: 'TRANSFERENCIA' });
  destino.vinculos.push({
    alunoId,
    inicio: hojeIso(),
    fim: null,
    saida: null,
    desde: Math.min(vinculo.desde, Math.max(1, provasDe(destino).length)),
  });
  const aluno = b.alunos.find((a) => a.id === alunoId)!;
  anotar(origem, u.nome, 'ALUNO_SAIU', { aluno: aluno.nome });
  anotar(destino, u.nome, 'ALUNO_ENTROU', { aluno: aluno.nome });
  anotar(aluno, u.nome, 'TRANSFERENCIA', { de: origem.nome, para: destino.nome });
}

/** Tira o aluno das turmas do idioma (ou de todas), guardando a passagem no histórico. */
export function sairDasTurmas(
  b: Banco,
  aluno: AlunoGravado,
  idioma: string | null,
  saida: Saida,
  por: string,
): void {
  for (const t of b.turmas)
    for (const v of ativos(t))
      if (v.alunoId === aluno.id && (!idioma || t.idioma === idioma)) {
        Object.assign(v, { fim: hojeIso(), saida });
        anotar(t, por, 'ALUNO_SAIU', { aluno: aluno.nome });
        anotar(aluno, por, 'TURMA_SAIDA', { turma: t.nome });
      }
}

/** Desde que unidades as notas do aluno são obrigatórias. */
function mudarInicio(b: Banco, t: TurmaGravada, alunoId: number, desde: number, por: string): void {
  const v = ativos(t).find((x) => x.alunoId === alunoId);
  if (!v) throw new Falha(404, 'nao_encontrado');
  const provas = provasDe(t);
  exigirValido(Number.isInteger(desde) && provas[desde - 1]);
  if (desde === desdeDe(t, alunoId)) return;
  v.desde = desde;
  anotar(t, por, 'UNIDADE_INICIAL', {
    aluno: b.alunos.find((a) => a.id === alunoId)!.nome,
    unidades: provas[desde - 1],
  });
}

export function encerrar(b: Banco, t: TurmaGravada, por: string): void {
  if (t.situacao === 'ENCERRADA') throw new Falha(409, 'turma_encerrada');
  for (const v of ativos(t)) {
    Object.assign(v, { fim: hojeIso(), saida: 'ENCERRAMENTO' });
    anotar(
      b.alunos.find((a) => a.id === v.alunoId)!,
      por,
      'TURMA_SAIDA',
      { turma: t.nome },
    );
  }
  t.situacao = 'ENCERRADA';
  anotar(t, por, 'ENCERRAMENTO');
}

/**
 * A turma segue para outro livro com quem passou. O livro que terminou fica guardado como estava.
 * Quem não passou sai, a não ser que ninguém tenha passado: aí a turma refaz o mesmo livro.
 */
export function mudarDeLivro(
  b: Banco,
  t: TurmaGravada,
  livroId: number,
  saem: number[],
  por: string,
): void {
  const hoje = hojeIso();
  const nome = (id: number) => b.livros.find((l) => l.id === id)!.nome;
  t.anteriores.push({
    ciclo: t.ciclo,
    livroId: t.livroId,
    professorId: t.professorId,
    avaliacao: t.avaliacao,
    fechamento: t.fechamento,
    vinculos: ciclosDe(t)
      .at(-1)!
      .vinculos.map((v) => (v.fim ? { ...v } : { ...v, fim: hoje, saida: 'ENCERRAMENTO' })),
    cicloInicio: t.cicloInicio,
    cicloFim: hoje,
  });
  for (const v of ativos(t)) {
    if (!saem.includes(v.alunoId)) {
      v.desde = 1;
      continue;
    }
    Object.assign(v, { fim: hoje, saida: 'REPROVACAO' });
    const aluno = b.alunos.find((a) => a.id === v.alunoId)!;
    anotar(t, por, 'ALUNO_SAIU', { aluno: aluno.nome });
    anotar(aluno, por, 'TURMA_SAIDA', { turma: t.nome });
  }
  if (livroId === t.livroId) anotar(t, por, 'LIVRO_REPETIDO', { livro: nome(livroId) });
  else anotar(t, por, 'LIVRO', { de: nome(t.livroId), para: nome(livroId) });
  Object.assign(t, {
    livroId,
    avaliacao: structuredClone(b.livros.find((l) => l.id === livroId)!.ativo),
    fechamento: structuredClone(FECHAMENTO_VAZIO),
    ciclo: t.ciclo + 1,
    cicloInicio: hoje,
  });
}

/** Dias da semana (1 = segunda) que caem no período. */
function diasDoPeriodo({ inicio, fim }: Periodo): Set<number> {
  const dias = new Set<number>();
  const d = new Date(`${inicio}T00:00:00Z`);
  for (let i = 0; i < 7 && d.toISOString().slice(0, 10) <= fim; i++) {
    dias.add(d.getUTCDay());
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return dias;
}

function substituir(b: Banco, t: TurmaGravada, e: Enviado<DadosSubstituicao>, u: UsuarioSimulado) {
  const s = b.equipe.find((c) => c.id === e.substitutoId && c.tipo === 'professores');
  exigirValido(
    s?.ativo &&
      s.id !== t.professorId &&
      dataValida(e.inicio) &&
      dataValida(e.fim) &&
      e.fim >= e.inicio &&
      e.motivo.trim(),
  );
  if (!s.idiomas.includes(t.idioma)) throw new Falha(409, 'professor_idioma');
  if (t.substituicoes.some((x) => x.inicio <= e.fim && x.fim >= e.inicio))
    throw new Falha(409, 'substituicao_repetida');
  const dias = diasDoPeriodo(e);
  const aulas = t.horarios.filter((h) => dias.has(h.dia));
  if (!aulas.length) throw new Falha(409, 'sem_aula_no_periodo');
  const registrar = resolver(b, conflitosProfessor(b, s.id, aulas, t.id, e), e.autorizar, u);
  t.substituicoes.push({
    id: Math.max(0, ...t.substituicoes.map((x) => x.id)) + 1,
    substitutoId: s.id,
    titularId: t.professorId,
    inicio: e.inicio,
    fim: e.fim,
    motivo: e.motivo.trim(),
    por: u.nome,
  });
  registrar(t);
  anotar(t, u.nome, 'SUBSTITUICAO', { substituto: s.nome });
  const dados = { turma: t.nome, substituto: s.nome, data: e.inicio, ate: e.fim };
  const aviso = { tipo: 'SUBSTITUICAO' as const, dados, rota: '/horarios' };
  avisar(b, pessoas(s.id), { ...aviso, texto: 'SUBSTITUI' }, u);
  avisar(b, pessoas(t.professorId), { ...aviso, texto: 'SUBSTITUIDO' }, u);
}

export function rotasTurmas(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  if (!/^\/api\/turmas(\/|$)/.test(url)) return undefined;
  exigir('turmas:ver');
  const visiveis = turmasVisiveis(b, u);
  if (url === '/api/turmas') {
    if (metodo === 'GET') return visiveis.map((t) => resumoDaTurma(b, t));
    exigir('turmas:editar');
    return detalhe(b, gravar(b, corpo as DadosTurma, null, u));
  }
  const rota = /^\/api\/turmas\/(\d+)(?:\/([\w-]+))?(?:\/([\w-]+))?$/.exec(url);
  const t = rota && visiveis.find((x) => x.id === Number(rota[1]));
  if (!t) throw new Falha(404, 'nao_encontrado');
  if (metodo === 'GET' && !rota[2]) return detalhe(b, t);
  exigir('turmas:editar');
  if (metodo === 'GET' && rota[2] === 'candidatos')
    return candidatos(b, t).map(({ id, codigo, nome }) => ({ id, codigo, nome }));
  if (rota[2] && t.situacao === 'ENCERRADA') throw new Falha(409, 'turma_encerrada');
  const e = (corpo ?? {}) as { alunoId: number; destinoId: number; autorizar?: boolean };
  switch (`${metodo} ${rota[2] ?? ''}`) {
    case 'PUT ':
      gravar(b, corpo as DadosTurma, t, u);
      break;
    case 'POST alunos':
      entrar(b, t, e.alunoId, !!e.autorizar, u);
      break;
    case 'PUT alunos':
      mudarInicio(b, t, Number(rota[3]), (corpo as { desde: number }).desde, u.nome);
      break;
    case 'POST transferencias':
      transferir(b, t, e.alunoId, e.destinoId, !!e.autorizar, u);
      break;
    case 'DELETE alunos': {
      const v = ativos(t).find((x) => x.alunoId === Number(rota[3]));
      if (!v) throw new Falha(404, 'nao_encontrado');
      sairDasTurmas(
        b,
        b.alunos.find((a) => a.id === v.alunoId)!,
        t.idioma,
        'RETIRADA',
        u.nome,
      );
      break;
    }
    case 'POST substituicoes':
      substituir(b, t, corpo as DadosSubstituicao, u);
      break;
    case 'DELETE substituicoes': {
      const retirada = t.substituicoes.find((s) => s.id === Number(rota[3]));
      if (!retirada) throw new Falha(404, 'nao_encontrado');
      t.substituicoes = t.substituicoes.filter((s) => s.id !== Number(rota[3]));
      anotar(t, u.nome, 'SUBSTITUICAO_REMOVIDA');
      if (retirada.fim >= hojeIso())
        avisar(
          b,
          pessoas(retirada.substitutoId, t.professorId),
          {
            tipo: 'SUBSTITUICAO',
            texto: 'SUBSTITUICAO_CANCELADA',
            dados: { turma: t.nome, data: retirada.inicio, ate: retirada.fim },
            rota: '/horarios',
          },
          u,
        );
      break;
    }
    case 'POST encerrar':
      // Com alunos, a turma só termina pelo fechamento do último livro.
      if (ativos(t).length) throw new Falha(409, 'turma_tem_alunos');
      encerrar(b, t, u.nome);
      break;
    default:
      return undefined;
  }
  return detalhe(b, t);
}
