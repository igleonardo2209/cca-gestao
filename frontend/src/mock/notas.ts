import { identificacao } from '../app/features/usuarios/modelos';
import { resumoTarefas } from './tarefas';
import {
  AlunoLancamento,
  AvaliacaoTurma,
  Boletim,
  DadosAvaliacao,
  Divisao,
  Lancamento,
  NotaEnviada,
  NotasDaTurma,
  NotasDoAluno,
  PainelNotas,
  ParteDaDivisao,
  RecuperacaoEnviada,
  ResultadoProva,
} from '../app/features/avaliacoes/modelos';
import {
  Criterio,
  criteriosNaProva,
  semDivisao,
  provasDoLivro,
} from '../app/features/materiais/modelos';
import { dataValida, hojeIso } from '../app/shared/formatos';
import {
  arredondar,
  NotaCriterio,
  notaDoCriterio,
  resultadoDaProva,
  resultadoDoLivro,
  notaDasTarefas,
} from './calculo-notas';
import { papelDe } from './configuracoes';
import { Banco, permissoesDe, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { noLivro } from './frequencia';
import {
  chaveDe,
  ciclosDe,
  desdeDe,
  diaLetivo,
  emAberto,
  porChave,
  provasDe,
  travaDasNotas,
} from './regras-turma';
import { anotar, cartaoDaTurma, daTurma, TurmaGravada, turmasVisiveis } from './turmas';

export interface AvaliacaoGravada extends DadosAvaliacao {
  id: number;
  turmaId: number;
  /** Livro da turma (`TurmaGravada.ciclo`). */
  ciclo: number;
  /** Unidades cobertas, como "1-2". */
  prova: string;
  professorId: number;
  /** Veio da Thematic Class da turma: nota, nome e data mudam lá. */
  thematicId?: number;
}
export interface NotaGravada {
  avaliacaoId: number;
  alunoId: number;
  /** A primeira é a original; as outras, recuperações. */
  tentativas: { valor: number; data: string }[];
}
export interface AlteracaoGravada {
  avaliacaoId: number;
  alunoId: number;
  tentativa: number;
  de: number | null;
  para: number | null;
  por: string;
  em: string;
}
export interface ObservacaoGravada {
  id: number;
  alunoId: number;
  turmaId: number;
  ciclo: number;
  texto: string;
  por: string;
  em: string;
}

type Avaliacao = Omit<AvaliacaoGravada, 'id' | 'professorId'> & { id: number | null };

const doTurma = (b: Banco, t: TurmaGravada, prova: string) =>
  b.avaliacoes.filter((a) => a.turmaId === t.id && a.ciclo === t.ciclo && a.prova === prova);
export const notaDe = (b: Banco, avaliacaoId: number | null, alunoId: number) =>
  b.notas.find((n) => n.avaliacaoId === avaliacaoId && n.alunoId === alunoId);
const melhorDe = (n?: NotaGravada) => (n ? Math.max(...n.tentativas.map((x) => x.valor)) : null);
const maiorId = (lista: { id: number }[]) => Math.max(0, ...lista.map((x) => x.id));
const nomeDe = (b: Banco, id: number) => b.equipe.find((c) => c.id === id)!.nome;
const raiz = (b: Banco, t: TurmaGravada) => b.turmas.find((x) => x.id === t.id)!;
const livroDe = (b: Banco, t: TurmaGravada) => b.livros.find((l) => l.id === t.livroId)!;

/** Quem está na turma; na encerrada, quem ficou até o fim. */
export const alunosDe = (b: Banco, t: TurmaGravada) =>
  [
    ...new Set(
      t.vinculos
        .filter((v) => (t.situacao === 'ATIVA' ? !v.fim : v.saida === 'ENCERRAMENTO'))
        .map((v) => v.alunoId),
    ),
  ]
    .map((id) => b.alunos.find((a) => a.id === id)!)
    .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));

export const semDividir = (t: TurmaGravada, prova: string) =>
  semDivisao(t.avaliacao!, provasDe(t).indexOf(prova));
/** O que cada critério vale nesta prova. O que o professor deixou com zero não entra. */
export const criteriosNa = (t: TurmaGravada, prova: string): Criterio[] =>
  criteriosNaProva(t.avaliacao!, provasDe(t).indexOf(prova)).filter(
    (c) => c.pontos > 0 || semDividir(t, prova),
  );

/** Cada critério tem ao menos uma avaliação: a padrão vale os próprios pontos dele. */
const padrao = (t: TurmaGravada, prova: string, c: Criterio): Avaliacao => ({
  id: null,
  turmaId: t.id,
  ciclo: t.ciclo,
  prova,
  criterio: c.nome,
  nome: c.nome,
  descricao: '',
  data: null,
  maximo: c.pontos,
  peso: 1,
});
function avaliacoesDe(b: Banco, t: TurmaGravada, prova: string): Avaliacao[] {
  const existentes = doTurma(b, t, prova);
  return criteriosNa(t, prova).flatMap((c) => {
    const proprias = existentes.filter((a) => a.criterio === c.nome);
    return proprias.length ? proprias : [padrao(t, prova, c)];
  });
}

// ───────────── Cálculo por aluno ─────────────

/** Turmas do mesmo livro de onde o aluno veio, da mais recente para a mais antiga. */
function origens(b: Banco, t: TurmaGravada, alunoId: number): TurmaGravada[] {
  const saiu = (v: { alunoId: number; saida: string | null }) =>
    v.alunoId === alunoId && ['TRANSFERENCIA', 'RETIRADA'].includes(v.saida!);
  return (
    b.turmas
      // É chamada para cada nota: montar os livros de todas as turmas deixaria as telas lentas.
      .filter((x) => x.id !== t.id && [x, ...x.anteriores].some((c) => c.vinculos.some(saiu)))
      .flatMap(ciclosDe)
      .filter((x) => x.livroId === t.livroId)
      .flatMap((x) => x.vinculos.filter(saiu).map((v) => ({ x, inicio: v.inicio })))
      .sort((x, y) => y.inicio.localeCompare(x.inicio) || y.x.id - x.x.id)
      .map(({ x }) => x)
  );
}
/** A nota é do aluno no livro: quem troca de turma traz as suas, até receber nota na turma nova. */
function trazidas(
  b: Banco,
  t: TurmaGravada,
  alunoId: number,
  prova: string,
  criterio: string,
): Avaliacao[] {
  for (const x of origens(b, t, alunoId)) {
    const comNota = doTurma(b, x, prova).filter(
      (a) => a.criterio === criterio && notaDe(b, a.id, alunoId),
    );
    if (comNota.length) return comNota;
  }
  return [];
}
export const tarefasNoLivro = (b: Banco, t: TurmaGravada, alunoId: number) =>
  resumoTarefas(b, [t, ...origens(b, t, alunoId)], alunoId);
/** As tarefas das unidades de uma prova, como "3-4", também as da turma de onde o aluno veio. */
function tarefasNaProva(b: Banco, t: TurmaGravada, alunoId: number, prova: string) {
  const [de, ate = de] = prova.split('-').map(Number);
  return resumoTarefas(b, [t, ...origens(b, t, alunoId)], alunoId, { de, ate });
}
export const frequenciaNoLivro = (b: Banco, t: TurmaGravada, alunoId: number) =>
  noLivro(b, [t, ...origens(b, t, alunoId)], alunoId);

interface CriterioDoAluno extends NotaCriterio {
  avaliacoes: Avaliacao[];
  trazido: boolean;
  /** Nota pelas tarefas de casa, mesmo quando vale a do professor. */
  calculada: number | null;
}
function criteriosDoAluno(
  b: Banco,
  t: TurmaGravada,
  alunoId: number,
  prova: string,
): CriterioDoAluno[] {
  const daTurma = avaliacoesDe(b, t, prova);
  return criteriosNa(t, prova).map((c) => {
    const proprias = daTurma.filter((a) => a.criterio === c.nome);
    // Sem a divisão, não há como dizer quanto o critério vale.
    if (!c.pontos)
      return {
        nome: c.nome,
        minimo: null,
        valor: null,
        completa: false,
        avaliacoes: proprias,
        trazido: false,
        calculada: null,
      };
    const outras = proprias.some((a) => notaDe(b, a.id, alunoId))
      ? []
      : trazidas(b, t, alunoId, prova, c.nome);
    const avaliacoes = outras.length ? outras : proprias;
    const nota = notaDoCriterio(
      avaliacoes.map((a) => ({ ...a, melhor: melhorDe(notaDe(b, a.id, alunoId)) })),
      c.pontos,
    );
    const tarefas = c.tarefas ? tarefasNaProva(b, t, alunoId, prova) : null;
    const calculada = tarefas && notaDasTarefas(tarefas, c.pontos);
    return {
      nome: c.nome,
      minimo: c.minimo,
      // A nota digitada pelo professor vale mais que a conta.
      ...(nota.valor === null && calculada !== null ? { valor: calculada, completa: true } : nota),
      avaliacoes,
      trazido: outras.length > 0,
      calculada,
    };
  });
}
const pelasTarefas = (b: Banco, alunoId: number, c: CriterioDoAluno) =>
  c.calculada !== null && !c.avaliacoes.some((a) => notaDe(b, a.id, alunoId));

/** Prova anterior à entrada do aluno, sem nenhuma nota, não é cobrada. Se alguém lançar nota, ela conta. */
function julgar(
  t: TurmaGravada,
  alunoId: number,
  prova: string,
  criterios: CriterioDoAluno[],
): ResultadoProva {
  const r = resultadoDaProva(criterios, t.avaliacao!.mediaMinima);
  const opcional = provasDe(t).indexOf(prova) + 1 < desdeDe(t, alunoId);
  return opcional && r.situacao === 'SEM_NOTAS' ? { ...r, situacao: 'DISPENSADA' } : r;
}
const provasDoAluno = (b: Banco, t: TurmaGravada, alunoId: number) =>
  provasDe(t).map((p) => julgar(t, alunoId, p, criteriosDoAluno(b, t, alunoId, p)));
export function resultadosDoAluno(b: Banco, t: TurmaGravada, alunoId: number) {
  const porProva = provasDoAluno(b, t, alunoId);
  return { porProva, livro: resultadoDoLivro(porProva) };
}
/** O que pede atenção no livro atual. Pendente é a avaliação que a turma já tem e o aluno não. */
export function atencaoNoLivro(b: Banco, t: TurmaGravada, alunoId: number) {
  const { mediaMinima } = t.avaliacao!;
  const resultados: ResultadoProva[] = [];
  const criterios: { nome: string; percentual: number }[] = [];
  let baixas = 0;
  let pendentes = 0;
  for (const prova of provasDe(t)) {
    const pontos = criteriosNa(t, prova);
    const doAluno = criteriosDoAluno(b, t, alunoId, prova);
    const r = julgar(t, alunoId, prova, doAluno);
    resultados.push(r);
    if (r.situacao === 'DISPENSADA') continue;
    doAluno.forEach((c, i) => {
      if (c.valor !== null)
        criterios.push({ nome: c.nome, percentual: (c.valor / pontos[i].pontos) * 100 });
      if (pelasTarefas(b, alunoId, c)) {
        baixas += (c.valor! / pontos[i].pontos) * 100 < mediaMinima ? 1 : 0;
        return;
      }
      for (const a of c.avaliacoes) {
        const melhor = melhorDe(notaDe(b, a.id, alunoId));
        if (melhor !== null) baixas += (melhor / a.maximo) * 100 < mediaMinima ? 1 : 0;
        else pendentes += a.id !== null && b.notas.some((n) => n.avaliacaoId === a.id) ? 1 : 0;
      }
    });
  }
  return { ...resultadoDoLivro(resultados), criterios, baixas, pendentes };
}
const resultadoFinal = (b: Banco, t: TurmaGravada, alunoId: number) =>
  b.resultados.find((r) => r.turmaId === t.id && r.ciclo === t.ciclo && r.alunoId === alunoId);

/** Um resumo por livro que o aluno fez em cada turma; o transferido segue na turma nova. */
export function notasDoAluno(b: Banco, alunoId: number): NotasDoAluno[] {
  const u = b.usuarios.find((x) => identificacao(x) === b.sessao)!;
  return turmasVisiveis(b, u)
    .flatMap(ciclosDe)
    .filter(
      (t) =>
        t.avaliacao && t.vinculos.some((v) => v.alunoId === alunoId && v.saida !== 'TRANSFERENCIA'),
    )
    .map((t) => {
      const final = resultadoFinal(b, t, alunoId);
      return {
        chave: chaveDe(t),
        turma: t.nome,
        livro: livroDe(b, t).nome,
        ...resultadosDoAluno(b, t, alunoId).livro,
        resultado: final?.resultado ?? null,
        fechado: !!t.passado || !!final,
        tarefas: tarefasNoLivro(b, t, alunoId),
      };
    });
}

// ───────────── Telas ─────────────

export const podeLancar = (b: Banco, t: TurmaGravada, u: UsuarioSimulado) =>
  !!t.avaliacao && 'notas:lancar' in permissoesDe(b, u) && !travaDasNotas(b, t, u);

export function painelDeNotas(b: Banco, turmas: TurmaGravada[]): PainelNotas {
  const hoje = hojeIso();
  const r: PainelNotas = { turmas: [], recuperacao: [] };
  for (const t of turmas.flatMap(ciclosDe).filter(emAberto)) {
    const alunos = t.avaliacao ? alunosDe(b, t) : [];
    const provas = provasDe(t);
    const medias: number[] = [];
    let faltando = 0;
    const emRecuperacao = new Set<number>();
    const comecadas = provas.map((p) =>
      doTurma(b, t, p).some(
        (a) => (a.data && a.data <= hoje) || b.notas.some((n) => n.avaliacaoId === a.id),
      ),
    );
    for (const { id, codigo, nome } of alunos) {
      const resultados = provas.map((p, i) => {
        const criterios = criteriosDoAluno(b, t, id, p);
        const r = julgar(t, id, p, criterios);
        if (comecadas[i] && r.situacao !== 'DISPENSADA')
          faltando += criterios
            .filter((c) => !pelasTarefas(b, id, c))
            .flatMap((c) => c.avaliacoes)
            .filter((a) => (!a.data || a.data <= hoje) && !notaDe(b, a.id, id)).length;
        return r;
      });
      const { media } = resultadoDoLivro(resultados);
      if (media !== null) medias.push(media);
      resultados.forEach((x, i) => {
        if (x.situacao !== 'RECUPERACAO') return;
        emRecuperacao.add(id);
        r.recuperacao.push({
          id,
          codigo,
          nome,
          turmaId: chaveDe(t),
          turma: t.nome,
          prova: i + 1,
          unidades: provas[i],
          total: x.total!,
          completa: x.completa,
          abaixo: x.abaixo,
        });
      });
    }
    r.turmas.push({
      ...cartaoDaTurma(b, t),
      chave: chaveDe(t),
      media: medias.length ? arredondar(medias.reduce((s, m) => s + m, 0) / medias.length) : null,
      emRecuperacao: emRecuperacao.size,
      faltando,
      semAvaliacao: !t.avaliacao,
    });
  }
  return r;
}

function grade(b: Banco, t: TurmaGravada, u: UsuarioSimulado): NotasDaTurma {
  return {
    chave: chaveDe(t),
    nome: t.nome,
    livros: ciclosDe(raiz(b, t)).map((c) => ({
      chave: chaveDe(c),
      livro: livroDe(b, c).nome,
      atual: !c.passado,
    })),
    livro: livroDe(b, t).nome,
    professor: nomeDe(b, t.professorId),
    provas: provasDe(t),
    mediaMinima: t.avaliacao?.mediaMinima ?? 0,
    semAvaliacao: !t.avaliacao,
    podeLancar: podeLancar(b, t, u),
    alunos: t.avaliacao
      ? alunosDe(b, t).map(({ id, codigo, nome }) => {
          const provas = provasDoAluno(b, t, id);
          return { id, codigo, nome, provas, ...resultadoDoLivro(provas) };
        })
      : [],
  };
}

/** Só o que não foi atingido: o critério abaixo do mínimo ou, com o total baixo, qualquer um. */
function recuperaveis(
  b: Banco,
  alunoId: number,
  criterios: CriterioDoAluno[],
  r: ResultadoProva,
  mediaMinima: number,
): AlunoLancamento['recuperaveis'] {
  if (r.situacao !== 'RECUPERACAO') return [];
  const totalBaixo = r.completa && r.total! < mediaMinima;
  return criterios
    .filter((c) => totalBaixo || r.abaixo.includes(c.nome))
    .flatMap((c) => c.avaliacoes)
    .flatMap((a) => {
      const melhor = melhorDe(notaDe(b, a.id, alunoId));
      return melhor !== null && melhor < a.maximo
        ? [{ avaliacaoId: a.id!, nome: a.nome, maximo: a.maximo, melhor }]
        : [];
    });
}

function divisaoDe(b: Banco, t: TurmaGravada, prova: string): Divisao | null {
  const { criterios, porProva } = t.avaliacao!;
  if (!criterios.some((c) => c.livre)) return null;
  const linha = porProva![provasDe(t).indexOf(prova)];
  const livres = new Set(criterios.filter((c) => c.livre).map((c) => c.nome));
  return {
    fixos: arredondar(linha.reduce((s, v, i) => s + (criterios[i].livre ? 0 : v.pontos!), 0)),
    partes: criterios.flatMap((c, i) =>
      c.livre ? [{ criterio: c.nome, pontos: linha[i].pontos }] : [],
    ),
    pendente: semDividir(t, prova),
    podeMudar: !doTurma(b, t, prova).some(
      (a) => livres.has(a.criterio) && b.notas.some((n) => n.avaliacaoId === a.id),
    ),
  };
}
function dividir(
  b: Banco,
  t: TurmaGravada,
  prova: string,
  partes: ParteDaDivisao[],
  u: UsuarioSimulado,
): void {
  const d = divisaoDe(b, t, prova);
  exigirValido(d);
  if (!d.podeMudar) throw new Falha(409, 'divisao_com_notas');
  const pontos = new Map(partes.map((p) => [p.criterio, p.pontos]));
  exigirValido(
    partes.length === d.partes.length &&
      d.partes.every((p) => notaValida(pontos.get(p.criterio), 100)) &&
      arredondar(partes.reduce((s, p) => s + p.pontos!, d.fixos)) === 100,
  );
  const { criterios, porProva } = t.avaliacao!;
  const linha = porProva![provasDe(t).indexOf(prova)];
  criterios.forEach((c, i) => {
    if (c.livre) linha[i].pontos = pontos.get(c.nome)!;
  });
  anotar(raiz(b, t), u.nome, 'DIVISAO', {
    unidades: prova,
    partes: partes.map((p) => `${p.criterio} ${String(p.pontos).replace('.', ',')}`).join(', '),
  });
}

function lancamento(b: Banco, t: TurmaGravada, n: number, u: UsuarioSimulado): Lancamento {
  const provas = provasDe(t);
  const prova = provas[n - 1];
  const livro = livroDe(b, t);
  const { mediaMinima } = t.avaliacao!;
  const avaliacoes = avaliacoesDe(b, t, prova);
  return {
    turmaId: chaveDe(t),
    turma: t.nome,
    livro: livro.nome,
    livroId: livro.id,
    temGabarito: provasDoLivro(livro.ativo).length ? !!livro.gabaritosPdf?.[prova] : null,
    prova: n,
    provas,
    mediaMinima,
    criterios: criteriosNa(t, prova),
    podeLancar: podeLancar(b, t, u),
    divisao: divisaoDe(b, t, prova),
    avaliacoes: avaliacoes.map(({ turmaId: _t, ciclo: _c, prova: _p, ...a }): AvaliacaoTurma => {
      const gravada = b.avaliacoes.find((x) => x.id === a.id);
      return {
        ...a,
        professor: nomeDe(b, gravada?.professorId ?? t.professorId),
        comNotas: b.notas.some((x) => x.avaliacaoId === a.id),
      };
    }),
    alunos: alunosDe(b, t).map(({ id, codigo, nome }) => {
      const doAlunoNaProva = criteriosDoAluno(b, t, id, prova);
      const r = julgar(t, id, prova, doAlunoNaProva);
      return {
        id,
        codigo,
        nome,
        ...r,
        tarefas: tarefasNaProva(b, t, id, prova),
        celulas: avaliacoes.map((a, i) => {
          const nota = notaDe(b, a.id, id);
          const c = doAlunoNaProva.find((x) => x.nome === a.criterio)!;
          const primeira = avaliacoes.findIndex((x) => x.criterio === a.criterio) === i;
          return {
            valor: nota?.tentativas[0].valor ?? null,
            recuperacoes: nota?.tentativas.slice(1) ?? [],
            melhor: melhorDe(nota),
            recebido: c.trazido && primeira ? c.valor : null,
            calculada: primeira && !c.trazido ? c.calculada : null,
          };
        }),
        recuperaveis: recuperaveis(b, id, doAlunoNaProva, r, mediaMinima),
      };
    }),
  };
}

function boletim(b: Banco, t: TurmaGravada, alunoId: number, u: UsuarioSimulado): Boletim {
  if (!t.avaliacao) throw new Falha(409, 'sem_avaliacao');
  const { id, codigo, nome } = b.alunos.find((a) => a.id === alunoId)!;
  const livro = livroDe(b, t);
  const provas = provasDe(t);
  const colunas = provas.map((p) => criteriosDoAluno(b, t, id, p));
  const resultados = colunas.map((c, i) => julgar(t, id, provas[i], c));
  const usadas = new Set(colunas.flat().flatMap((c) => c.avaliacoes.map((a) => a.id)));
  const final = resultadoFinal(b, t, id);
  const saiu = t.vinculos.filter((v) => v.alunoId === id).at(-1)?.fim;
  const observar = 'boletim:observar' in permissoesDe(b, u) && emAberto(t);
  const todas = permissoesDe(b, u)['boletim:observar'] === 'TODOS';
  return {
    escola: papelDe(b, 'boletins'),
    aluno: { id, codigo, nome },
    turmaId: chaveDe(t),
    turma: t.nome,
    idioma: t.idioma,
    livro: livro.nome,
    nivel: livro.nivel,
    professor: nomeDe(b, t.professorId),
    // Quem saiu no meio do livro fica no ano em que saiu.
    ano:
      final?.ano ?? (saiu ? Number(saiu.slice(0, 4)) : Math.max(t.ano, new Date().getFullYear())),
    mediaMinima: t.avaliacao.mediaMinima,
    provas,
    criterios: t.avaliacao.criterios.map((c, i) => ({
      nome: c.nome,
      pontos: t.avaliacao!.porProva ? null : c.pontos,
      notas: colunas.map((linhas, p) => {
        const linha = linhas.find((x) => x.nome === c.nome);
        return {
          ate: t.avaliacao!.porProva?.[p][i].pontos || null,
          valor: linha?.valor ?? null,
          completa: linha?.completa ?? true,
          recuperacao: !!linha?.avaliacoes.some((a) => {
            const n = notaDe(b, a.id, id);
            return !!n && melhorDe(n)! > n.tentativas[0].valor;
          }),
        };
      }),
    })),
    resultados,
    ...resultadoDoLivro(resultados),
    resultado: final?.resultado ?? null,
    frequencia: frequenciaNoLivro(b, t, id),
    observacoes: b.observacoes
      .filter((o) => o.alunoId === id && o.turmaId === t.id && o.ciclo === t.ciclo)
      .map(({ alunoId: _a, turmaId: _t, ciclo: _c, ...o }) => ({
        ...o,
        podeRemover: observar && (todas || o.por === u.nome),
      })),
    podeObservar: observar,
    alteracoes: todas
      ? b.alteracoes
          .filter((a) => a.alunoId === id && usadas.has(a.avaliacaoId))
          .map(({ avaliacaoId, alunoId: _a, ...a }) => {
            const avaliacao = b.avaliacoes.find((x) => x.id === avaliacaoId)!;
            return { ...a, prova: avaliacao.prova, avaliacao: avaliacao.nome };
          })
          .reverse()
      : null,
  };
}

/**
 * Todos os boletins do aluno, do primeiro livro ao atual, como saem no papel.
 * Quem trocou de turma no meio do livro tem um só, o da turma nova, que já traz as notas.
 */
export function boletinsDoAluno(b: Banco, alunoId: number, u: UsuarioSimulado): Boletim[] {
  const desde = (t: TurmaGravada) => {
    const { inicio } = t.vinculos.filter((v) => v.alunoId === alunoId).at(-1)!;
    return inicio > t.cicloInicio ? inicio : t.cicloInicio;
  };
  const feitos = b.turmas
    .flatMap(ciclosDe)
    .filter(
      (t) =>
        t.avaliacao && t.vinculos.some((v) => v.alunoId === alunoId && v.saida !== 'TRANSFERENCIA'),
    );
  const seguiu = (t: TurmaGravada) =>
    feitos.some(
      (x) =>
        desde(x) > desde(t) &&
        origens(b, x, alunoId).some((o) => o.id === t.id && o.ciclo === t.ciclo),
    );
  return feitos
    .filter((t) => !seguiu(t))
    .sort((x, y) => desde(x).localeCompare(desde(y)) || x.id - y.id)
    .map((t) => {
      const r = boletim(b, t, alunoId, u);
      const observacoes = r.observacoes.map((o) => ({ ...o, podeRemover: false }));
      return { ...r, observacoes, podeObservar: false, alteracoes: null };
    });
}

// ───────────── Gravação ─────────────

const doisDecimais = (v: number) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;
export const notaValida = (v: unknown, maximo: number): v is number =>
  typeof v === 'number' && v >= 0 && v <= maximo && doisDecimais(v);

export function criar(
  b: Banco,
  t: TurmaGravada,
  prova: string,
  d: DadosAvaliacao,
  u: UsuarioSimulado,
): AvaliacaoGravada {
  const nova: AvaliacaoGravada = {
    ...d,
    id: maiorId(b.avaliacoes) + 1,
    turmaId: t.id,
    ciclo: t.ciclo,
    prova,
    professorId: daTurma(t, u) ? u.colaboradorId : t.professorId,
  };
  b.avaliacoes.push(nova);
  return nova;
}
export const registrar = (b: Banco, u: UsuarioSimulado, a: Omit<AlteracaoGravada, 'por' | 'em'>) =>
  b.alteracoes.push({ ...a, por: u.nome, em: new Date().toISOString() });

function lancar(
  b: Banco,
  t: TurmaGravada,
  prova: string,
  notas: NotaEnviada[],
  u: UsuarioSimulado,
): void {
  const alunos = new Set(alunosDe(b, t).map((a) => a.id));
  const avaliacoes = avaliacoesDe(b, t, prova);
  // Confere tudo antes: ou grava todas as notas, ou nenhuma.
  const conferidas = notas.map((n) => {
    const a = avaliacoes.find((x) => x.id === n.avaliacaoId && x.criterio === n.criterio);
    if (!a || !alunos.has(n.alunoId)) throw new Falha(409, 'conflito');
    if (a.thematicId) throw new Falha(409, 'nota_da_thematic');
    const atual = notaDe(b, a.id, n.alunoId);
    if ((atual?.tentativas[0].valor ?? null) !== n.anterior) throw new Falha(409, 'conflito');
    exigirValido(n.valor === null || notaValida(n.valor, a.maximo));
    if (a.data && a.data > hojeIso()) throw new Falha(409, 'avaliacao_futura', { nome: a.nome });
    if (n.valor === null && atual && atual.tentativas.length > 1)
      throw new Falha(409, 'nota_com_recuperacao');
    return { ...n, a, atual };
  });
  const criadas = new Map<string, number>();
  for (const { a, atual, alunoId, anterior, valor } of conferidas) {
    if (valor === anterior) continue;
    let id = a.id ?? criadas.get(a.criterio);
    if (!id) {
      id = criar(b, t, prova, { ...a, data: hojeIso() }, u).id;
      criadas.set(a.criterio, id);
    }
    const pelaConta = criteriosDoAluno(b, t, alunoId, prova).find(
      (c) => c.nome === a.criterio,
    )!.calculada;
    if (valor === null) b.notas = b.notas.filter((x) => x !== atual);
    else if (atual) atual.tentativas[0].valor = valor;
    else b.notas.push({ avaliacaoId: id, alunoId, tentativas: [{ valor, data: hojeIso() }] });
    // Trocar a nota da conta pela do professor, ou voltar a ela, também é alteração.
    if (anterior !== null || pelaConta !== null)
      registrar(b, u, {
        avaliacaoId: id,
        alunoId,
        tentativa: 0,
        de: anterior ?? pelaConta,
        para: valor ?? pelaConta,
      });
  }
}

function recuperar(
  b: Banco,
  t: TurmaGravada,
  prova: string,
  e: RecuperacaoEnviada,
  u: UsuarioSimulado,
): void {
  exigirValido(alunosDe(b, t).some((a) => a.id === e.alunoId));
  const criterios = criteriosDoAluno(b, t, e.alunoId, prova);
  const { mediaMinima } = t.avaliacao!;
  const alvo = recuperaveis(
    b,
    e.alunoId,
    criterios,
    resultadoDaProva(criterios, mediaMinima),
    mediaMinima,
  ).find((r) => r.avaliacaoId === e.avaliacaoId);
  if (!alvo) throw new Falha(409, 'sem_recuperacao');
  exigirValido(
    notaValida(e.valor, alvo.maximo) &&
      dataValida(e.data) &&
      e.data <= hojeIso() &&
      diaLetivo(b, e.data),
  );
  const nota = notaDe(b, e.avaliacaoId, e.alunoId)!;
  nota.tentativas.push({ valor: e.valor, data: e.data });
  registrar(b, u, {
    avaliacaoId: e.avaliacaoId,
    alunoId: e.alunoId,
    tentativa: nota.tentativas.length - 1,
    de: null,
    para: e.valor,
  });
}

/** Desfaz a última recuperação, lançada por engano. */
function desfazerRecuperacao(
  b: Banco,
  t: TurmaGravada,
  prova: string,
  avaliacaoId: number,
  alunoId: number,
  u: UsuarioSimulado,
): void {
  const nota = notaDe(b, avaliacaoId, alunoId);
  const daProva =
    alunosDe(b, t).some((a) => a.id === alunoId) &&
    criteriosDoAluno(b, t, alunoId, prova).some((c) =>
      c.avaliacoes.some((a) => a.id === avaliacaoId),
    );
  if (!daProva || !nota || nota.tentativas.length < 2) throw new Falha(404, 'nao_encontrado');
  const { valor } = nota.tentativas.pop()!;
  registrar(b, u, {
    avaliacaoId,
    alunoId,
    tentativa: nota.tentativas.length,
    de: valor,
    para: null,
  });
}

function conferirAvaliacao(
  b: Banco,
  t: TurmaGravada,
  prova: string,
  d: DadosAvaliacao,
): DadosAvaliacao {
  exigirValido(
    d.nome.trim() &&
      criteriosNa(t, prova).some((c) => c.nome === d.criterio) &&
      d.maximo > 0 &&
      d.maximo <= 1000 &&
      doisDecimais(d.maximo) &&
      d.peso > 0 &&
      d.peso <= 100 &&
      doisDecimais(d.peso) &&
      (d.data === null || (dataValida(d.data) && diaLetivo(b, d.data))),
  );
  const { criterio, data, maximo, peso } = d;
  return { criterio, data, maximo, peso, nome: d.nome.trim(), descricao: d.descricao.trim() };
}

/** Com `padrao`, a pessoa está ajustando a avaliação padrão; sem ele, acrescentando outra ao lado. */
function novaAvaliacao(
  b: Banco,
  t: TurmaGravada,
  prova: string,
  e: DadosAvaliacao & { padrao: boolean },
  u: UsuarioSimulado,
): void {
  const d = conferirAvaliacao(b, t, prova, e);
  const vazio = !doTurma(b, t, prova).some((a) => a.criterio === d.criterio);
  if (e.padrao && !vazio) throw new Falha(409, 'conflito');
  if (!e.padrao && vazio)
    criar(
      b,
      t,
      prova,
      padrao(
        t,
        prova,
        criteriosNa(t, prova).find((c) => c.nome === d.criterio)!,
      ),
      u,
    );
  criar(b, t, prova, d, u);
}
function editarAvaliacao(b: Banco, t: TurmaGravada, a: AvaliacaoGravada, e: DadosAvaliacao): void {
  const d = conferirAvaliacao(b, t, a.prova, e);
  const notas = b.notas.filter((n) => n.avaliacaoId === a.id);
  if (notas.length && d.criterio !== a.criterio) throw new Falha(409, 'avaliacao_com_notas');
  if (notas.length && d.data && d.data > hojeIso())
    throw new Falha(409, 'avaliacao_futura', { nome: a.nome });
  const maior = Math.max(0, ...notas.flatMap((n) => n.tentativas.map((x) => x.valor)));
  if (d.maximo < maior) throw new Falha(409, 'maximo_menor_que_nota', { nota: maior });
  Object.assign(a, d);
}

export function rotasNotas(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  if (url === '/api/notas' && metodo === 'GET') {
    exigir('avaliacoes:ver');
    return painelDeNotas(b, turmasVisiveis(b, u));
  }
  const rota = /^\/api\/turmas\/([\d-]+)\/(notas|boletins)(?:\/(\d+)(\/.+)?)?$/.exec(url);
  if (!rota) return undefined;
  exigir('avaliacoes:ver');
  const t = porChave(turmasVisiveis(b, u), rota[1]);
  const [, , tipo, numero, resto = ''] = rota;
  if (!numero) return tipo === 'notas' && metodo === 'GET' ? grade(b, t, u) : undefined;

  if (tipo === 'boletins') {
    const alunoId = Number(numero);
    if (!t.vinculos.some((v) => v.alunoId === alunoId)) throw new Falha(404, 'nao_encontrado');
    const observacao = /^\/observacoes(?:\/(\d+))?$/.exec(resto);
    if (metodo === 'GET' && !resto) return boletim(b, t, alunoId, u);
    if (!observacao) return undefined;
    exigir('boletim:observar');
    if (!emAberto(t)) throw new Falha(409, 'turma_encerrada');
    if (metodo === 'POST' && !observacao[1]) {
      const texto = (corpo as { texto: string }).texto.trim();
      exigirValido(texto && texto.length <= 500);
      b.observacoes.push({
        id: maiorId(b.observacoes) + 1,
        alunoId,
        turmaId: t.id,
        ciclo: t.ciclo,
        texto,
        por: u.nome,
        em: new Date().toISOString(),
      });
      return boletim(b, t, alunoId, u);
    }
    if (metodo !== 'DELETE') return undefined;
    const alvo = boletim(b, t, alunoId, u).observacoes.find((o) => o.id === Number(observacao[1]));
    if (!alvo) throw new Falha(404, 'nao_encontrado');
    if (!alvo.podeRemover) throw new Falha(403, 'sem_permissao');
    b.observacoes = b.observacoes.filter((o) => o.id !== alvo.id);
    return boletim(b, t, alunoId, u);
  }

  if (!t.avaliacao) throw new Falha(409, 'sem_avaliacao');
  const n = Number(numero);
  const prova = provasDe(t)[n - 1];
  if (!prova) throw new Falha(404, 'nao_encontrado');
  if (metodo === 'GET' && !resto) return lancamento(b, t, n, u);

  exigir('notas:lancar');
  const trava = travaDasNotas(b, t, u);
  if (trava) throw trava;
  if (metodo === 'PUT' && resto === '/divisao') {
    dividir(b, t, prova, corpo as ParteDaDivisao[], u);
    return lancamento(b, t, n, u);
  }
  if (semDividir(t, prova)) throw new Falha(409, 'sem_divisao');
  const avaliacao = /^\/avaliacoes\/(\d+)$/.exec(resto);
  const desfazer = /^\/recuperacoes\/(\d+)\/(\d+)$/.exec(resto);
  if (metodo === 'PUT' && !resto) lancar(b, t, prova, corpo as NotaEnviada[], u);
  else if (metodo === 'POST' && resto === '/recuperacoes')
    recuperar(b, t, prova, corpo as RecuperacaoEnviada, u);
  else if (metodo === 'DELETE' && desfazer)
    desfazerRecuperacao(b, t, prova, Number(desfazer[1]), Number(desfazer[2]), u);
  else if (metodo === 'POST' && resto === '/avaliacoes')
    novaAvaliacao(b, t, prova, corpo as DadosAvaliacao & { padrao: boolean }, u);
  else if (avaliacao) {
    const a = doTurma(b, t, prova).find((x) => x.id === Number(avaliacao[1]));
    if (!a) throw new Falha(404, 'nao_encontrado');
    if (a.thematicId) throw new Falha(409, 'nota_da_thematic');
    if (metodo === 'PUT') editarAvaliacao(b, t, a, corpo as DadosAvaliacao);
    else if (metodo === 'DELETE') {
      if (b.notas.some((x) => x.avaliacaoId === a.id)) throw new Falha(409, 'avaliacao_com_notas');
      b.avaliacoes = b.avaliacoes.filter((x) => x !== a);
    } else return undefined;
  } else return undefined;
  return lancamento(b, t, n, u);
}
