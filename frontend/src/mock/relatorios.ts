import { comecaCom } from '../app/shared/buscar';
import {
  ColunaRelatorio,
  LinhaRelatorio,
  OpcoesRelatorio,
  Relatorio,
  RELATORIOS,
  TipoColuna,
  Valor,
} from '../app/features/relatorios/modelos';
import { dataValida, hojeIso, somarDias } from '../app/shared/formatos';
import type { ResultadoGravado } from './ano-letivo';
import { arredondar } from './calculo-notas';
import { papelDe } from './configuracoes';
import { Banco, permissoesDe, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { frequenciaNoLivro, alunosDe, resultadosDoAluno } from './notas';
import { frequenciaNoPeriodo, substituicaoEm, situacoesDe, totais } from './frequencia';
import { emRisco } from './painel';
import { pendencias, temAula } from './planejamento';
import { cicloNaData, ciclosDe, provasDe } from './regras-turma';
import { resumoDaTurma, TurmaGravada, turmasVisiveis } from './turmas';

interface Consulta {
  b: Banco;
  u: UsuarioSimulado;
  /** Um item por livro de cada turma ao alcance, já filtrados. */
  ciclos: TurmaGravada[];
  de: string;
  ate: string;
  passa: (t: TurmaGravada) => boolean;
  aluno: (a: { codigo: string; nome: string }) => boolean;
  faixa: (v: number | null) => boolean;
  q: (nome: string) => string;
}
type Resposta = Pick<Relatorio, 'colunas' | 'linhas' | 'resumo'>;

const col = (id: string, tipo: TipoColuna = 'texto'): ColunaRelatorio => ({ id, tipo });
const nums = (...ids: string[]) => ids.map((id) => col(id, 'numero'));
const media = (v: number[]) =>
  v.length ? arredondar(v.reduce((s, x) => s + x, 0) / v.length) : null;
const parte = (n: number, total: number) => (total ? (n / total) * 100 : null);
const alunoDe = (b: Banco, id: number) => b.alunos.find((a) => a.id === id)!;
const nomeDe = (b: Banco, id: number) => b.equipe.find((c) => c.id === id)!.nome;
const livroDe = (b: Banco, t: TurmaGravada) => b.livros.find((l) => l.id === t.livroId)!;
const soma = (linhas: LinhaRelatorio[], id: string) =>
  linhas.reduce((s, l) => s + Number(l[id] ?? 0), 0);
const distintos = (linhas: LinhaRelatorio[], id = 'codigo') =>
  new Set(linhas.map((l) => l[id])).size;
const contagem = (linhas: LinhaRelatorio[], id: string, valor: Valor) =>
  linhas.filter((l) => l[id] === valor).length;
const total = (id: string, valor: Valor, tipo: TipoColuna = 'numero') => ({ id, tipo, valor });
/** Quem deu, ou daria, a aula naquele dia. */
const quemDeu = (t: TurmaGravada, data: string) =>
  substituicaoEm(t, data)?.substitutoId ?? cicloNaData(t, data).professorId;
const doLivro = (b: Banco, t: TurmaGravada) => ({
  turma: t.nome,
  idioma: t.idioma,
  livro: livroDe(b, t).nome,
  professor: nomeDe(b, t.professorId),
});
const DO_LIVRO = [col('turma'), col('idioma'), col('livro'), col('professor')];
const ALUNO = [col('codigo'), col('aluno')];

// ───────────── Alunos ─────────────

function alunos({ b, passa, aluno, q }: Consulta): Resposta {
  const porTurma = ['turma', 'livro', 'professor'].some(q);
  const linhas = b.alunos
    .filter((a) => aluno(a) && (!q('situacao') || q('situacao') === `alunos.${a.situacao}`))
    .flatMap((a): LinhaRelatorio[] => {
      const base = {
        codigo: a.codigo,
        aluno: a.nome,
        situacao: `alunos.${a.situacao}`,
        entrada: a.entrada,
      };
      const vazio = { idioma: null, livro: null, nivel: null, turma: null, professor: null };
      const linhas = a.percursos.flatMap((p) => {
        const livro = b.livros.find((l) => l.id === p.livroId)!;
        const t = b.turmas.find(
          (x) => x.idioma === p.idioma && x.vinculos.some((v) => v.alunoId === a.id && !v.fim),
        );
        const serve = t
          ? passa(t)
          : !porTurma &&
            (!q('idioma') || q('idioma') === p.idioma) &&
            (!q('nivel') || q('nivel') === livro.nivel);
        return serve
          ? [
              {
                ...base,
                idioma: p.idioma,
                livro: livro.nome,
                nivel: livro.nivel,
                turma: t?.nome ?? null,
                professor: t ? nomeDe(b, t.professorId) : null,
              },
            ]
          : [];
      });
      // Sem idioma definido, só aparece quando nenhum filtro depende dele.
      const livre = !porTurma && !q('idioma') && !q('nivel');
      return linhas.length || a.percursos.length || !livre ? linhas : [{ ...base, ...vazio }];
    });
  return {
    colunas: [
      ...ALUNO,
      col('situacao', 'chaves'),
      col('idioma'),
      col('livro'),
      col('nivel'),
      col('turma'),
      col('professor'),
      col('entrada', 'data'),
    ],
    linhas,
    resumo: [total('alunos', distintos(linhas))],
  };
}

function historico(c: Consulta): Resposta {
  const { b, ciclos, aluno } = c;
  const antigos = resultados(c)
    .filter(({ r, t }) => !t && aluno(alunoDe(b, r.alunoId)))
    .map(({ r }) => ({
      codigo: alunoDe(b, r.alunoId).codigo,
      aluno: alunoDe(b, r.alunoId).nome,
      turma: null,
      idioma: r.idioma,
      livro: r.livro,
      professor: r.professor,
      nivel: r.nivel,
      inicio: null,
      fim: hojeIso(new Date(r.em)),
      media: r.media,
      frequencia: parte(r.presencas, r.presencas + r.faltas),
      situacao: `fechamento.${r.resultado}`,
    }));
  const doSistema = ciclos.flatMap((t) =>
    [...new Set(t.vinculos.map((v) => v.alunoId))]
      .map((id) => alunoDe(b, id))
      .filter(aluno)
      .map((a) => {
        const passagens = t.vinculos.filter((v) => v.alunoId === a.id);
        const ultima = passagens.at(-1)!;
        const final = b.resultados.find(
          (r) => r.turmaId === t.id && r.ciclo === t.ciclo && r.alunoId === a.id,
        );
        return {
          codigo: a.codigo,
          aluno: a.nome,
          ...doLivro(b, t),
          nivel: livroDe(b, t).nivel,
          inicio: passagens[0].inicio > t.cicloInicio ? passagens[0].inicio : t.cicloInicio,
          fim: ultima.fim,
          media: final
            ? final.media
            : t.avaliacao
              ? resultadosDoAluno(b, t, a.id).livro.media
              : null,
          frequencia: frequenciaNoLivro(b, t, a.id).percentual,
          situacao: final
            ? `fechamento.${final.resultado}`
            : ultima.saida
              ? `saidas.${ultima.saida}`
              : 'alunos.EM_CURSO',
        };
      }),
  );
  const linhas = [...antigos, ...doSistema].sort(
    (x, y) =>
      x.aluno.localeCompare(y.aluno, 'pt-BR') ||
      (x.inicio ?? x.fim!).localeCompare(y.inicio ?? y.fim!),
  );
  return {
    colunas: [
      ...ALUNO,
      col('idioma'),
      col('livro'),
      col('nivel'),
      col('turma'),
      col('professor'),
      col('inicio', 'data'),
      col('fim', 'data'),
      col('media', 'numero'),
      col('frequencia', 'percentual'),
      col('situacao', 'chaves'),
    ],
    linhas,
    resumo: [total('alunos', distintos(linhas))],
  };
}

// ───────────── Frequência ─────────────

const PRESENCAS = [...nums('presencas', 'faltas', 'justificadas'), col('frequencia', 'percentual')];
const contar = ({ presencas, faltas, justificadas, percentual }: ReturnType<typeof totais>) => ({
  presencas,
  faltas,
  justificadas,
  frequencia: percentual,
});
const resumoPresencas = (linhas: LinhaRelatorio[]) => {
  const [presencas, faltas] = [soma(linhas, 'presencas'), soma(linhas, 'faltas')];
  return [
    total('frequencia', parte(presencas, presencas + faltas), 'percentual'),
    total('faltas', faltas),
    total('justificadas', soma(linhas, 'justificadas')),
  ];
};
const aulasDe = ({ b, passa, de, ate }: Consulta) =>
  b.aulas
    .filter((a) => a.data >= de && a.data <= ate)
    .flatMap((a) => {
      const t = b.turmas.find((x) => x.id === a.turmaId)!;
      return passa(cicloNaData(t, a.data)) ? [{ a, t: cicloNaData(t, a.data) }] : [];
    });

/** A conta da tela de Frequência: o aluno no idioma, mesmo que tenha trocado de turma. */
function frequenciaAlunos(c: Consulta): Resposta {
  const { b, u, de, ate, passa, aluno, faixa, q } = c;
  const ultimas = new Map<string, { t: TurmaGravada; alunoId: number; ate: string }>();
  for (const t of turmasVisiveis(b, u))
    for (const v of t.vinculos)
      if (v.inicio <= ate && (!v.fim || v.fim >= de)) {
        const chave = `${v.alunoId} ${t.idioma}`;
        const fim = v.fim ?? '9';
        if (fim > (ultimas.get(chave)?.ate ?? ''))
          ultimas.set(chave, { t: cicloNaData(t, v.fim), alunoId: v.alunoId, ate: fim });
      }
  const linhas = [...ultimas.values()]
    .filter(({ t, alunoId }) => passa(t) && aluno(alunoDe(b, alunoId)))
    .map(({ t, alunoId }) => {
      const f = frequenciaNoPeriodo(b, alunoId, t.idioma, de, ate);
      const { codigo, nome } = alunoDe(b, alunoId);
      return {
        codigo,
        aluno: nome,
        turma: t.nome,
        idioma: t.idioma,
        professor: nomeDe(b, t.professorId),
        ...contar(f),
        alerta: f.alerta ? 'frequencia.baixa' : null,
      };
    })
    .filter((l) => faixa(l.frequencia) && (!q('situacao') || l.alerta === q('situacao')))
    .sort((x, y) => x.aluno.localeCompare(y.aluno, 'pt-BR'));
  return {
    colunas: [
      ...ALUNO,
      col('turma'),
      col('idioma'),
      col('professor'),
      ...PRESENCAS,
      col('alerta', 'chaves'),
    ],
    linhas,
    resumo: [
      ...resumoPresencas(linhas),
      total('em_alerta', contagem(linhas, 'alerta', 'frequencia.baixa')),
    ],
  };
}

function frequenciaTurmas(c: Consulta): Resposta {
  const { b, faixa } = c;
  const grupos = new Map<string, ReturnType<typeof aulasDe>>();
  for (const x of aulasDe(c)) {
    const chave = `${x.t.id}-${x.t.ciclo}`;
    grupos.set(chave, [...(grupos.get(chave) ?? []), x]);
  }
  const linhas = [...grupos.values()]
    .map((aulas) => ({
      ...doLivro(b, aulas[0].t),
      aulas: aulas.length,
      ...contar(
        totais(
          b,
          situacoesDe(
            b,
            aulas.map(({ a }) => a),
          ),
        ),
      ),
    }))
    .filter((l) => faixa(l.frequencia))
    .sort((x, y) => x.turma.localeCompare(y.turma, 'pt-BR'));
  return {
    colunas: [...DO_LIVRO, ...nums('aulas'), ...PRESENCAS],
    linhas,
    resumo: [total('aulas', soma(linhas, 'aulas')), ...resumoPresencas(linhas)],
  };
}

function faltas(c: Consulta): Resposta {
  const { b, aluno, q } = c;
  const linhas = aulasDe(c)
    .flatMap(({ a, t }) =>
      a.presencas
        .filter((p) => p.situacao !== 'PRESENTE' && aluno(alunoDe(b, p.alunoId)))
        .map((p) => ({
          data: a.data,
          codigo: alunoDe(b, p.alunoId).codigo,
          aluno: alunoDe(b, p.alunoId).nome,
          turma: t.nome,
          idioma: t.idioma,
          professor: nomeDe(
            b,
            quemDeu(
              b.turmas.find((x) => x.id === t.id)!,
              a.data,
            ),
          ),
          situacao: `presenca.${situacoesDe(b, [a], p.alunoId)[0] === 'PRESENTE' ? 'REPOSTA' : p.situacao}`,
          justificativa: p.justificativa || null,
        })),
    )
    .filter((l) => !q('situacao') || l.situacao === q('situacao'))
    .sort((x, y) => y.data.localeCompare(x.data) || x.aluno.localeCompare(y.aluno, 'pt-BR'));
  return {
    colunas: [
      col('data', 'data'),
      ...ALUNO,
      col('turma'),
      col('idioma'),
      col('professor'),
      col('situacao', 'chaves'),
      col('justificativa'),
    ],
    linhas,
    resumo: [
      total('faltas', contagem(linhas, 'situacao', 'presenca.AUSENTE')),
      total('justificadas', contagem(linhas, 'situacao', 'presenca.JUSTIFICADO')),
      total('repostas', contagem(linhas, 'situacao', 'presenca.REPOSTA')),
      total('alunos', distintos(linhas)),
    ],
  };
}

// ───────────── Notas ─────────────

function notas({ b, ciclos, aluno, faixa, de, ate }: Consulta): Resposta {
  const linhas = ciclos.flatMap((t) =>
    b.avaliacoes
      .filter((a) => a.turmaId === t.id && a.ciclo === t.ciclo)
      .flatMap((a) =>
        b.notas
          .filter((n) => n.avaliacaoId === a.id && aluno(alunoDe(b, n.alunoId)))
          .map((n) => {
            const nota = Math.max(...n.tentativas.map((x) => x.valor));
            return {
              // Sem data na avaliação, vale o dia do lançamento.
              data: a.data ?? n.tentativas[0].data,
              codigo: alunoDe(b, n.alunoId).codigo,
              aluno: alunoDe(b, n.alunoId).nome,
              turma: t.nome,
              livro: livroDe(b, t).nome,
              professor: nomeDe(b, a.professorId),
              unidades: a.prova,
              avaliacao: a.nome,
              original: n.tentativas[0].valor,
              recuperacoes: n.tentativas.length - 1,
              nota,
              maximo: a.maximo,
              aproveitamento: (nota / a.maximo) * 100,
            };
          }),
      ),
  );
  const filtradas = linhas
    .filter((l) => l.data >= de && l.data <= ate && faixa(l.aproveitamento))
    .sort(
      (x, y) =>
        x.turma.localeCompare(y.turma, 'pt-BR') ||
        x.aluno.localeCompare(y.aluno, 'pt-BR') ||
        x.unidades.localeCompare(y.unidades, undefined, { numeric: true }),
    );
  return {
    colunas: [
      ...ALUNO,
      col('turma'),
      col('livro'),
      col('professor'),
      col('unidades'),
      col('avaliacao'),
      col('data', 'data'),
      ...nums('original', 'recuperacoes', 'nota', 'maximo'),
      col('aproveitamento', 'percentual'),
    ],
    linhas: filtradas,
    resumo: [
      total('notas', filtradas.length),
      total('aproveitamento', media(filtradas.map((l) => l.aproveitamento)), 'percentual'),
    ],
  };
}

const comNotas = (c: Consulta) =>
  c.ciclos
    .filter((t) => t.avaliacao)
    .map((t) => ({
      t,
      alunos: alunosDe(c.b, t).map((a) => ({ a, ...resultadosDoAluno(c.b, t, a.id) })),
    }));

function mediasAlunos(c: Consulta): Resposta {
  const linhas = comNotas(c)
    .flatMap(({ t, alunos }) =>
      alunos
        .filter(({ a }) => c.aluno(a))
        .map(({ a, livro, porProva }) => ({
          codigo: a.codigo,
          aluno: a.nome,
          ...doLivro(c.b, t),
          provas: porProva.filter((p) => p.completa).length,
          media: livro.media,
          minima: t.avaliacao!.mediaMinima,
          situacao: `notas.${livro.situacao}`,
        })),
    )
    .filter((l) => c.faixa(l.media) && (!c.q('situacao') || l.situacao === c.q('situacao')))
    .sort((x, y) => x.aluno.localeCompare(y.aluno, 'pt-BR'));
  return {
    colunas: [
      ...ALUNO,
      ...DO_LIVRO,
      ...nums('provas', 'media', 'minima'),
      col('situacao', 'chaves'),
    ],
    linhas,
    resumo: [
      total('media', media(linhas.flatMap((l) => l.media ?? []))),
      total('em_recuperacao', contagem(linhas, 'situacao', 'notas.EM_RECUPERACAO')),
    ],
  };
}

function mediasTurmas(c: Consulta): Resposta {
  const linhas = comNotas(c)
    .map(({ t, alunos }) => {
      const medias = alunos.flatMap((a) => a.livro.media ?? []);
      return {
        ...doLivro(c.b, t),
        alunos: alunos.length,
        com_media: medias.length,
        media: media(medias),
        menor: medias.length ? Math.min(...medias) : null,
        maior: medias.length ? Math.max(...medias) : null,
        em_recuperacao: alunos.filter((a) => a.livro.situacao === 'EM_RECUPERACAO').length,
      };
    })
    .filter((l) => c.faixa(l.media));
  return {
    colunas: [
      ...DO_LIVRO,
      ...nums('alunos', 'com_media', 'media', 'menor', 'maior', 'em_recuperacao'),
    ],
    linhas,
    resumo: [
      total('turmas', distintos(linhas, 'turma')),
      total('em_recuperacao', soma(linhas, 'em_recuperacao')),
    ],
  };
}

function recuperacoes(c: Consulta): Resposta {
  const { b, q } = c;
  // A nota acompanha quem troca de turma: vale qualquer turma do mesmo livro.
  const livroDaAvaliacao = new Map(
    b.avaliacoes.map((a) => {
      const t = b.turmas.find((x) => x.id === a.turmaId)!;
      return [a.id, ciclosDe(t).find((x) => x.ciclo === a.ciclo)!.livroId];
    }),
  );
  const linhas = comNotas(c)
    .flatMap(({ t, alunos }) =>
      alunos
        .filter(({ a }) => c.aluno(a))
        .flatMap(({ a, porProva }) =>
          provasDe(t).map((prova, i) => {
            const feitas = b.notas.filter(
              (n) =>
                n.alunoId === a.id &&
                n.tentativas.length > 1 &&
                livroDaAvaliacao.get(n.avaliacaoId) === t.livroId &&
                b.avaliacoes.find((x) => x.id === n.avaliacaoId)!.prova === prova,
            );
            return {
              codigo: a.codigo,
              aluno: a.nome,
              ...doLivro(b, t),
              unidades: prova,
              total: porProva[i].total,
              minima: t.avaliacao!.mediaMinima,
              abaixo: porProva[i].abaixo.join(', ') || null,
              recuperacoes: feitas.reduce((s, n) => s + n.tentativas.length - 1, 0),
              situacao: `notas.${porProva[i].situacao}`,
            };
          }),
        ),
    )
    .filter((l) => l.recuperacoes || l.situacao === 'notas.RECUPERACAO')
    .filter((l) => !q('situacao') || l.situacao === q('situacao'));
  return {
    colunas: [
      ...ALUNO,
      ...DO_LIVRO,
      col('unidades'),
      ...nums('total', 'minima'),
      col('abaixo'),
      ...nums('recuperacoes'),
      col('situacao', 'chaves'),
    ],
    linhas,
    resumo: [
      total('em_recuperacao', contagem(linhas, 'situacao', 'notas.RECUPERACAO')),
      total('recuperacoes', soma(linhas, 'recuperacoes')),
      total('alunos', distintos(linhas)),
    ],
  };
}

/** Resultados confirmados. `t` falta nos livros feitos antes de a turma existir no sistema. */
function resultados({ b, ciclos, q }: Consulta) {
  const nomeLivro = b.livros.find((l) => l.id === Number(q('livro')))?.nome;
  const professor = b.equipe.find((c) => c.id === Number(q('professor')))?.nome;
  return b.resultados.flatMap((r): { r: ResultadoGravado; t?: TurmaGravada }[] => {
    if (b.turmas.some((x) => x.id === r.turmaId)) {
      const t = ciclos.find((x) => x.id === r.turmaId && x.ciclo === r.ciclo);
      return t ? [{ r, t }] : [];
    }
    const serve =
      !q('turma') &&
      (!q('idioma') || r.idioma === q('idioma')) &&
      (!q('livro') || r.livro === nomeLivro) &&
      (!q('professor') || r.professor === professor) &&
      (!q('nivel') || r.nivel === q('nivel'));
    return serve ? [{ r }] : [];
  });
}
const resumoFinal = (aprovados: number, reprovados: number) => [
  total('aprovados', aprovados),
  total('reprovados', reprovados),
  total('aprovacao', parte(aprovados, aprovados + reprovados), 'percentual'),
];

function aprovacao(c: Consulta): Resposta {
  const { b, q } = c;
  const linhas = resultados(c)
    .filter(({ r }) => (!q('ano') || r.ano === Number(q('ano'))) && c.aluno(alunoDe(b, r.alunoId)))
    .map(({ r, t }) => ({
      ano: String(r.ano),
      codigo: alunoDe(b, r.alunoId).codigo,
      aluno: alunoDe(b, r.alunoId).nome,
      turma: t?.nome ?? null,
      idioma: r.idioma,
      livro: r.livro,
      professor: r.professor,
      media: r.media,
      frequencia: parte(r.presencas, r.presencas + r.faltas),
      situacao: `fechamento.${r.resultado}`,
    }))
    .filter((l) => c.faixa(l.media) && (!q('situacao') || l.situacao === q('situacao')))
    .sort((x, y) => y.ano.localeCompare(x.ano) || x.aluno.localeCompare(y.aluno, 'pt-BR'));
  return {
    colunas: [
      col('ano'),
      ...ALUNO,
      ...DO_LIVRO,
      col('media', 'numero'),
      col('frequencia', 'percentual'),
      col('situacao', 'chaves'),
    ],
    linhas,
    resumo: resumoFinal(
      contagem(linhas, 'situacao', 'fechamento.APROVADO'),
      contagem(linhas, 'situacao', 'fechamento.REPROVADO'),
    ),
  };
}

function riscos({ b, u, passa, aluno, q }: Consulta): Resposta {
  const linhas = emRisco(b, turmasVisiveis(b, u).filter(passa))
    .filter(aluno)
    .map((a) => ({
      codigo: a.codigo,
      aluno: a.nome,
      turma: a.turma,
      idioma: a.idioma,
      professor: a.professor,
      media: a.media,
      frequencia: a.frequencia,
      motivos: a.motivos.map((m) => `riscos.${m}`).join('|'),
    }))
    .filter((l) => !q('situacao') || l.motivos.split('|').includes(q('situacao')));
  return {
    colunas: [
      ...ALUNO,
      col('turma'),
      col('idioma'),
      col('professor'),
      col('media', 'numero'),
      col('frequencia', 'percentual'),
      col('motivos', 'chaves'),
    ],
    linhas,
    resumo: [total('alunos', distintos(linhas))],
  };
}

// ───────────── Turmas ─────────────

function turmas({ b, u, passa, q }: Consulta): Resposta {
  const linhas = turmasVisiveis(b, u)
    .filter(passa)
    .map((t) => {
      const r = resumoDaTurma(b, t);
      const ativa = t.situacao === 'ATIVA';
      return {
        ...doLivro(b, t),
        nivel: r.nivel,
        alunos: r.alunoIds.length,
        capacidade: t.capacidade,
        vagas: ativa ? r.vagas : null,
        ocupacao: ativa ? parte(r.alunoIds.length, t.capacidade) : null,
        situacao: ativa ? `turmas.${r.lotacao}` : 'turmas.encerrada',
      };
    })
    .filter((l) => !q('situacao') || l.situacao === q('situacao'))
    .sort((x, y) => x.turma.localeCompare(y.turma, 'pt-BR'));
  const abertas = linhas.filter((l) => l.vagas !== null);
  return {
    colunas: [
      ...DO_LIVRO,
      col('nivel'),
      ...nums('alunos', 'capacidade', 'vagas'),
      col('ocupacao', 'percentual'),
      col('situacao', 'chaves'),
    ],
    linhas,
    resumo: [
      total('turmas_ativas', abertas.length),
      total('vagas', soma(abertas, 'vagas')),
      total('ocupacao', parte(soma(abertas, 'alunos'), soma(abertas, 'capacidade')), 'percentual'),
    ],
  };
}

// ───────────── Professores ─────────────

const professoresDe = ({ b, q }: Consulta) =>
  b.equipe
    .filter((c) => c.tipo === 'professores' && (!q('professor') || c.id === Number(q('professor'))))
    .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));

/** Dias de aula já passados em que ninguém fez a chamada, por quem daria a aula. */
function semChamada({ b, u, de, ate }: Consulta): Map<number, number> {
  const ontem = somarDias(hojeIso(), -1);
  const fim = ate < ontem ? ate : ontem;
  const dadas = new Set(b.aulas.map((a) => `${a.turmaId} ${a.data}`));
  const n = new Map<number, number>();
  for (const t of turmasVisiveis(b, u)) {
    const inicio = `${t.ano}-01-01`;
    for (let d = de > inicio ? de : inicio; d <= fim; d = somarDias(d, 1))
      if (!dadas.has(`${t.id} ${d}`) && temAula(b, t, d)) {
        const id = quemDeu(t, d);
        n.set(id, (n.get(id) ?? 0) + 1);
      }
  }
  return n;
}

function professores(c: Consulta): Resposta {
  const { b, u, de, ate } = c;
  const visiveis = turmasVisiveis(b, u);
  const faltando = semChamada(c);
  const planeja = 'planejamento:ver' in permissoesDe(b, u);
  const planos = planeja ? pendencias(b, visiveis, u).faltam : [];
  const aulas = b.aulas
    .filter((a) => a.data >= de && a.data <= ate)
    .map((a) => ({
      a,
      professorId: quemDeu(
        visiveis.find((t) => t.id === a.turmaId)!,
        a.data,
      ),
    }));
  const linhas = professoresDe(c).map((p) => {
    const suas = visiveis.filter((t) => t.situacao === 'ATIVA' && t.professorId === p.id);
    const dadas = aulas.filter((x) => x.professorId === p.id);
    const ausencias = p.ausencias.filter((x) => x.inicio <= ate && x.fim >= de);
    return {
      codigo: p.codigo,
      professor: p.nome,
      turmas: suas.length,
      alunos: new Set(suas.flatMap((t) => alunosDe(b, t).map((a) => a.id))).size,
      registradas: dadas.length,
      sem_chamada: faltando.get(p.id) ?? 0,
      frequencia: totais(
        b,
        situacoesDe(
          b,
          dadas.map(({ a }) => a),
        ),
      ).percentual,
      substituicoes: visiveis
        .flatMap((t) => t.substituicoes)
        .filter((s) => s.substitutoId === p.id && s.inicio <= ate && s.fim >= de).length,
      faltas_professor: ausencias.filter((x) => x.tipo === 'FALTA').length,
      atrasos: ausencias.filter((x) => x.tipo === 'ATRASO').length,
      ...(planeja && {
        sem_plano: planos
          .filter((x) => x.professor === p.nome)
          .reduce((s, x) => s + x.datas.length, 0),
      }),
    };
  });
  return {
    colunas: [
      col('codigo'),
      col('professor'),
      ...nums('turmas', 'alunos', 'registradas', 'sem_chamada'),
      col('frequencia', 'percentual'),
      ...nums('substituicoes', 'faltas_professor', 'atrasos', ...(planeja ? ['sem_plano'] : [])),
    ],
    linhas,
    resumo: [
      total('registradas', soma(linhas, 'registradas')),
      total('sem_chamada', soma(linhas, 'sem_chamada')),
    ],
  };
}

function desempenho(c: Consulta): Resposta {
  const livros = comNotas(c);
  const finais = resultados(c);
  const linhas = professoresDe(c)
    .map((p) => {
      const seus = livros.filter(({ t }) => t.professorId === p.id);
      const alunos = seus.flatMap((x) => x.alunos);
      const r = finais
        .filter(({ r, t }) => (t ? t.professorId === p.id : r.professor === p.nome))
        .map((x) => x.r.resultado);
      const aprovados = r.filter((x) => x === 'APROVADO').length;
      return {
        codigo: p.codigo,
        professor: p.nome,
        turmas: new Set(seus.map(({ t }) => t.id)).size,
        com_media: alunos.filter((a) => a.livro.media !== null).length,
        media: media(alunos.flatMap((a) => a.livro.media ?? [])),
        em_recuperacao: alunos.filter((a) => a.livro.situacao === 'EM_RECUPERACAO').length,
        aprovados,
        reprovados: r.length - aprovados,
        aprovacao: parte(aprovados, r.length),
      };
    })
    .filter((l) => l.turmas || l.aprovados || l.reprovados);
  return {
    colunas: [
      col('codigo'),
      col('professor'),
      ...nums('turmas', 'com_media', 'media', 'em_recuperacao', 'aprovados', 'reprovados'),
      col('aprovacao', 'percentual'),
    ],
    linhas,
    resumo: resumoFinal(soma(linhas, 'aprovados'), soma(linhas, 'reprovados')),
  };
}

/** O motivo fica só na ficha: pode tratar de saúde. */
function ausencias(c: Consulta): Resposta {
  const { de, ate, q } = c;
  const linhas = professoresDe(c)
    .flatMap((p) =>
      p.ausencias
        .filter((x) => x.inicio <= ate && x.fim >= de)
        .map((x) => ({
          codigo: p.codigo,
          professor: p.nome,
          tipo: `ausencias.${x.tipo}`,
          inicio: x.inicio,
          fim: x.fim,
          minutos: x.minutos,
          justificada: x.justificada ? 'relatorios.sim' : 'relatorios.nao',
        })),
    )
    .filter((l) => !q('situacao') || l.tipo === q('situacao'))
    .sort((x, y) => y.inicio.localeCompare(x.inicio));
  return {
    colunas: [
      col('codigo'),
      col('professor'),
      col('tipo', 'chaves'),
      col('inicio', 'data'),
      col('fim', 'data'),
      col('minutos', 'numero'),
      col('justificada', 'chaves'),
    ],
    linhas,
    resumo: [
      total('faltas_professor', contagem(linhas, 'tipo', 'ausencias.FALTA')),
      total('atrasos', contagem(linhas, 'tipo', 'ausencias.ATRASO')),
    ],
  };
}

function substituicoes({ b, u, de, ate, q }: Consulta): Resposta {
  const professor = Number(q('professor'));
  const linhas = turmasVisiveis(b, u)
    .filter(
      (t) =>
        (!q('turma') || t.id === Number(q('turma'))) && (!q('idioma') || t.idioma === q('idioma')),
    )
    .flatMap((t) =>
      t.substituicoes
        .filter((s) => s.inicio <= ate && s.fim >= de)
        .filter((s) => !professor || [s.titularId, s.substitutoId].includes(professor))
        .map((s) => ({
          turma: t.nome,
          idioma: t.idioma,
          titular: nomeDe(b, s.titularId),
          substituto: nomeDe(b, s.substitutoId),
          inicio: s.inicio,
          fim: s.fim,
          aulas: b.aulas.filter((a) => a.turmaId === t.id && a.data >= s.inicio && a.data <= s.fim)
            .length,
        })),
    )
    .sort((x, y) => y.inicio.localeCompare(x.inicio));
  return {
    colunas: [
      col('turma'),
      col('idioma'),
      col('titular'),
      col('substituto'),
      col('inicio', 'data'),
      col('fim', 'data'),
      ...nums('aulas'),
    ],
    linhas,
    resumo: [total('substituicoes', linhas.length)],
  };
}

const MONTAR: Record<string, (c: Consulta) => Resposta> = {
  alunos,
  historico,
  frequencia_alunos: frequenciaAlunos,
  frequencia_turmas: frequenciaTurmas,
  faltas,
  notas,
  medias_alunos: mediasAlunos,
  medias_turmas: mediasTurmas,
  recuperacoes,
  aprovacao,
  riscos,
  turmas,
  professores,
  desempenho,
  ausencias,
  substituicoes,
};

// ───────────── Consulta ─────────────

function opcoes(b: Banco, u: UsuarioSimulado): OpcoesRelatorio {
  const nomes = (lista: { id: number; nome: string }[]) =>
    lista
      .map(({ id, nome }) => ({ id, nome }))
      .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR', { numeric: true }));
  return {
    anos: [...new Set([...b.anos.map((a) => a.ano), new Date().getFullYear()])].sort(
      (x, y) => y - x,
    ),
    idiomas: b.idiomas.map((i) => i.nome),
    niveis: [...new Set(b.livros.flatMap((l) => l.nivel ?? []))].sort(),
    turmas: nomes(turmasVisiveis(b, u)),
    livros: nomes(b.livros),
    professores: nomes(b.equipe.filter((c) => c.tipo === 'professores')),
  };
}

/** Sem datas, vale o ano escolhido ou o atual; com uma só, o resto do ano dela. */
function periodo(q: Consulta['q']): { de: string; ate: string } {
  const datas = [q('de'), q('ate')];
  exigirValido(datas.every((d) => !d || dataValida(d)));
  const ano = (outra: string) => outra.slice(0, 4) || q('ano') || hojeIso().slice(0, 4);
  const [de, ate] = [datas[0] || `${ano(datas[1])}-01-01`, datas[1] || `${ano(datas[0])}-12-31`];
  exigirValido(de <= ate);
  return { de, ate };
}

export function rotasRelatorios(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const rota = /^\/api\/relatorios(?:\/(\w+))?$/.exec(url);
  // O filtro pode ter o nome do aluno: vai no corpo, porque endereços ficam em registros.
  if (!rota || metodo !== (rota[1] ? 'POST' : 'GET')) return undefined;
  exigir('relatorios:ver');
  if (!rota[1]) return opcoes(b, u);
  const definicao = RELATORIOS.find((r) => r.id === rota[1]);
  if (!definicao) throw new Falha(404, 'nao_encontrado');
  definicao.exige.forEach(exigir);

  const filtros = (corpo ?? {}) as Record<string, unknown>;
  const q = (nome: string) => String(filtros[nome] ?? '');
  const limites = [q('min'), q('max')].map((v) => (v ? Number(v) : null));
  exigirValido(limites.every((v) => v === null || Number.isFinite(v)));
  const [min, max] = limites;
  const passa = (t: TurmaGravada) =>
    (!q('idioma') || t.idioma === q('idioma')) &&
    (!q('turma') || t.id === Number(q('turma'))) &&
    (!q('livro') || t.livroId === Number(q('livro'))) &&
    (!q('professor') || t.professorId === Number(q('professor'))) &&
    (!q('nivel') || livroDe(b, t).nivel === q('nivel'));
  const termo = q('aluno');
  const comPeriodo = definicao.filtros.includes('periodo');
  const datas = comPeriodo ? periodo(q) : { de: '', ate: '9' };
  const resposta = MONTAR[definicao.id]({
    b,
    u,
    q,
    passa,
    ...datas,
    ciclos: turmasVisiveis(b, u).flatMap(ciclosDe).filter(passa),
    aluno: (a) => comecaCom(a.nome, termo) || comecaCom(a.codigo, termo),
    // Com faixa informada, quem ainda não tem o número fica de fora.
    faixa: (v) =>
      (min === null && max === null) ||
      (v !== null && v >= (min ?? -Infinity) && v <= (max ?? Infinity)),
  });
  const { de, ate } = comPeriodo ? datas : { de: null, ate: null };
  return { id: definicao.id, de, ate, ...resposta, escola: papelDe(b, 'boletins') };
}
