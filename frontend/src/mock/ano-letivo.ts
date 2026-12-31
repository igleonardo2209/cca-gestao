import {
  AcaoFechamento,
  AlunoNoFechamento,
  AnoLetivo,
  DetalheAno,
  Etapa,
  Fechamento,
  Destino,
  Resultado,
} from '../app/features/ano-letivo/modelos';
import { dataValida } from '../app/shared/formatos';
import { AlunoGravado, Banco, permissoesDe, UsuarioSimulado } from './dados';
import { avisar, comPermissao, darBaixa, pessoas } from './avisar';
import { exigirValido, Falha } from './falha';
import { alunosDe, frequenciaNoLivro, resultadosDoAluno } from './notas';
import { chaveDe, ciclosDe, emAberto, etapaDe, porChave, provasDe } from './regras-turma';
import {
  anotar,
  encerrar,
  mudarDeLivro,
  sairDasTurmas,
  TurmaGravada,
  turmasVisiveis,
} from './turmas';

/** Fotografia do fim de um livro: não muda se o livro ou a turma mudarem depois. */
export interface ResultadoGravado {
  alunoId: number;
  turmaId: number;
  ciclo: number;
  ano: number;
  idioma: string;
  livro: string;
  nivel: string | null;
  professor: string;
  media: number;
  presencas: number;
  faltas: number;
  justificadas: number;
  resultado: Resultado;
  por: string;
  em: string;
}

const ACOES: Record<
  AcaoFechamento,
  { de: Etapa; campo: 'finalizada' | 'revisada' | 'confirmada'; permissao: string }
> = {
  FINALIZAR: { de: 'ABERTA', campo: 'finalizada', permissao: 'notas:lancar' },
  REVISAR: { de: 'FINALIZADA', campo: 'revisada', permissao: 'fechamento:revisar' },
  CONFIRMAR: { de: 'REVISADA', campo: 'confirmada', permissao: 'fechamento:confirmar' },
};
const pode = (b: Banco, u: UsuarioSimulado, permissao: string) => permissao in permissoesDe(b, u);
const livroDe = (b: Banco, t: TurmaGravada) => b.livros.find((l) => l.id === t.livroId)!;
const professorDe = (b: Banco, t: TurmaGravada) =>
  b.equipe.find((c) => c.id === t.professorId)!.nome;
const semResultado = (t: TurmaGravada) => !emAberto(t) && etapaDe(t) !== 'CONFIRMADA';

/** Quem termina o livro com alguma prova em recuperação é reprovado. */
function alunosDoFechamento(b: Banco, t: TurmaGravada): AlunoNoFechamento[] {
  if (!t.avaliacao) return [];
  const provas = provasDe(t);
  return alunosDe(b, t).map(({ id, nome }) => {
    const { livro, porProva } = resultadosDoAluno(b, t, id);
    return {
      id,
      nome,
      media: livro.media,
      resultado: livro.parcial
        ? null
        : livro.situacao === 'EM_RECUPERACAO'
          ? 'REPROVADO'
          : 'APROVADO',
      faltam: provas.filter(
        (_, i) => !porProva[i].completa && porProva[i].situacao !== 'DISPENSADA',
      ),
    };
  });
}

/** O que a pessoa pode fazer agora. Depois de reaberta, só coordenação e direção recomeçam. */
function acaoDe(b: Banco, t: TurmaGravada, u: UsuarioSimulado): AcaoFechamento | null {
  if (!t.avaliacao || !emAberto(t)) return null;
  const [acao, { permissao }] = Object.entries(ACOES).find(([, a]) => a.de === etapaDe(t))! as [
    AcaoFechamento,
    { permissao: string },
  ];
  if (t.fechamento.reaberta && !pode(b, u, 'notas:reabrir')) return null;
  return pode(b, u, permissao) ? acao : null;
}

/**
 * O livro seguinte. Se a turma já passou deste, é para onde ela foi: no último infantil, quem
 * escolheu foi a direção.
 */
function proximoDe(b: Banco, t: TurmaGravada): number | null {
  if (t.passado) {
    const seguinte = ciclosDe(b.turmas.find((x) => x.id === t.id)!)[t.ciclo].livroId;
    if (seguinte !== t.livroId) return seguinte;
  }
  return livroDe(b, t).proximoId;
}

/** A coleção infantil acabou com aprovados: a direção diz se a turma continua em outra. */
const pedeDestino = (b: Banco, t: TurmaGravada, alunos: AlunoNoFechamento[]) =>
  t.situacao === 'ATIVA' &&
  livroDe(b, t).publico === 'INFANTIL' &&
  !proximoDe(b, t) &&
  alunos.some((a) => a.resultado === 'APROVADO');

const destinosDe = (b: Banco, t: TurmaGravada) =>
  b.livros
    .filter((l) => l.disponivel && l.idioma === t.idioma && l.id !== t.livroId)
    .map(({ id, nome }) => ({ id, nome }));

function fechamento(b: Banco, t: TurmaGravada, u: UsuarioSimulado): Fechamento {
  const livro = livroDe(b, t);
  const alunos = alunosDoFechamento(b, t);
  const acao = acaoDe(b, t, u);
  const { antes: _a, conferir, ...passos } = t.fechamento;
  return {
    ...passos,
    conferir,
    etapa: etapaDe(t),
    semResultado: semResultado(t),
    livro: livro.nome,
    proximo: b.livros.find((l) => l.id === proximoDe(b, t))?.nome ?? null,
    destinos: acao === 'CONFIRMAR' && pedeDestino(b, t, alunos) ? destinosDe(b, t) : null,
    alunos,
    acao,
    passado: !!t.passado,
    podeReabrir: etapaDe(t) !== 'ABERTA' && pode(b, u, 'notas:reabrir'),
  };
}

/** Aprovado vai para o próximo livro, ou conclui a sequência; reprovado fica no mesmo. */
function destinoDe(t: TurmaGravada, resultado: Resultado, proximoId: number | null) {
  const aprovado = resultado === 'APROVADO';
  return {
    livroId: aprovado && proximoId ? proximoId : t.livroId,
    situacao: aprovado && !proximoId ? ('CONCLUIDO' as const) : ('EM_CURSO' as const),
  };
}
/**
 * O resultado mudou depois de reaberto: ajusta o livro do aluno, se ele ainda não seguiu outro caminho.
 * Devolve falso quando não mexeu.
 */
function corrigirLivro(
  b: Banco,
  t: TurmaGravada,
  aluno: AlunoGravado,
  resultado: Resultado,
  por: string,
): boolean {
  const p = aluno.percursos.find((x) => x.idioma === t.idioma)!;
  const proximoId = proximoDe(b, t);
  const destino = destinoDe(t, resultado, proximoId);
  if (p.livroId === destino.livroId && p.situacao === destino.situacao) return true;
  const atual = b.turmas.find(
    (x) => x.idioma === t.idioma && x.vinculos.some((v) => v.alunoId === aluno.id && !v.fim),
  );
  const comNotas = b.avaliacoes.some(
    (a) =>
      a.turmaId === atual?.id &&
      a.ciclo === atual.ciclo &&
      b.notas.some((n) => n.avaliacaoId === a.id && n.alunoId === aluno.id),
  );
  // Está na mesma turma, já no livro seguinte e ainda sem notas: sai dela e volta ao livro anterior.
  const soSeguiu = atual?.id === t.id && !comNotas;
  if (
    (atual && !soSeguiu) ||
    p.situacao === 'INTERROMPIDO' ||
    ![t.livroId, proximoId].includes(p.livroId)
  )
    return false;
  if (atual) sairDasTurmas(b, aluno, t.idioma, 'REPROVACAO', por);
  Object.assign(p, destino);
  return true;
}

function confirmar(
  b: Banco,
  t: TurmaGravada,
  alunos: AlunoNoFechamento[],
  proximoId: number | null,
  por: string,
): void {
  const livro = livroDe(b, t);
  const em = new Date().toISOString();
  const ano = new Date().getFullYear();
  const primeira = t.situacao === 'ATIVA';
  const { antes } = t.fechamento;
  t.fechamento.conferir = [];
  for (const { id, nome, media, resultado } of alunos) {
    const { presencas, faltas, justificadas } = frequenciaNoLivro(b, t, id);
    b.resultados.push({
      alunoId: id,
      turmaId: t.id,
      ciclo: t.ciclo,
      ano,
      idioma: t.idioma,
      livro: livro.nome,
      nivel: livro.nivel,
      professor: professorDe(b, t),
      media: media!,
      presencas,
      faltas,
      justificadas,
      resultado: resultado!,
      por,
      em,
    });
    const aluno = b.alunos.find((a) => a.id === id)!;
    if (antes[id] === resultado) continue;
    anotar(aluno, por, resultado!, { livro: livro.nome, ano: String(ano) });
    if (primeira)
      Object.assign(
        aluno.percursos.find((p) => p.idioma === t.idioma)!,
        destinoDe(t, resultado!, proximoId),
      );
    else if (!corrigirLivro(b, t, aluno, resultado!, por)) t.fechamento.conferir.push(nome);
  }
  if (!primeira) return;
  const turma = b.turmas.find((x) => x.id === t.id)!;
  const reprovados = alunos.filter((a) => a.resultado === 'REPROVADO').map((a) => a.id);
  // Ninguém passou: a turma refaz o livro junta. Sem próximo livro, o curso acabou.
  if (reprovados.length === alunos.length) mudarDeLivro(b, turma, t.livroId, [], por);
  else if (proximoId) mudarDeLivro(b, turma, proximoId, reprovados, por);
  else encerrar(b, turma, por);
}

const chaveFechamento = (t: TurmaGravada) => `fechamento:${t.id}:${t.ciclo}`;
const rotaNotas = (t: TurmaGravada) => `/avaliacoes/${chaveDe(t)}`;

/** Para onde a turma vai. O último livro infantil só fecha com a escolha feita. */
function escolherProximo(
  b: Banco,
  t: TurmaGravada,
  alunos: AlunoNoFechamento[],
  { livroId, encerrar: fim }: EnvioFechamento,
): number | null {
  const escolheu = livroId != null || !!fim;
  if (!pedeDestino(b, t, alunos)) {
    // A sequência mudou com a janela aberta: o que a pessoa leu já não vale.
    if (escolheu) throw new Falha(409, 'conflito');
    return proximoDe(b, t);
  }
  if (!escolheu) throw new Falha(409, 'fechamento_sem_destino');
  if (livroId == null) return null;
  exigirValido(!fim && destinosDe(b, t).some((l) => l.id === livroId));
  return livroId;
}

interface EnvioFechamento {
  acao: AcaoFechamento;
  livroId?: number | null;
  encerrar?: boolean;
}

function avancar(b: Banco, t: TurmaGravada, envio: EnvioFechamento, u: UsuarioSimulado): void {
  const { acao } = envio;
  const regra = ACOES[acao];
  exigirValido(regra);
  if (!pode(b, u, regra.permissao)) throw new Falha(403, 'sem_permissao');
  if (!t.avaliacao) throw new Falha(409, 'sem_avaliacao');
  if (!emAberto(t)) throw new Falha(409, 'turma_encerrada');
  if (etapaDe(t) !== regra.de) throw new Falha(409, 'conflito');
  if (acaoDe(b, t, u) !== acao) throw new Falha(403, 'sem_permissao');
  // Confere em todas as etapas: um aluno pode ter entrado na turma depois da anterior.
  const alunos = alunosDoFechamento(b, t);
  if (!alunos.length) throw new Falha(409, 'fechamento_sem_alunos');
  const n = alunos.filter((a) => !a.resultado).length;
  if (n) throw new Falha(409, 'fechamento_pendente', { n });
  const proximoId = acao === 'CONFIRMAR' ? escolherProximo(b, t, alunos, envio) : null;
  t.fechamento[regra.campo] = { por: u.nome, em: new Date().toISOString() };
  anotar(t, u.nome, `FECHAMENTO_${acao}`, { livro: livroDe(b, t).nome });
  const aviso = { dados: { turma: t.nome, livro: livroDe(b, t).nome }, rota: rotaNotas(t) };
  darBaixa(b, chaveFechamento(t));
  if (acao !== 'CONFIRMAR') {
    const seguinte = acao === 'FINALIZAR' ? 'REVISAR' : 'CONFIRMAR';
    avisar(
      b,
      comPermissao(ACOES[seguinte].permissao),
      { tipo: 'APROVACAO', texto: `NOTAS_${seguinte}`, ...aviso, chaves: [chaveFechamento(t)] },
      u,
    );
  }
  if (acao !== 'CONFIRMAR') return;
  const { ciclo } = t;
  t.fechamento.reaberta = false;
  confirmar(b, t, alunos, proximoId, u.nome);
  // A turma pode já estar no livro seguinte; o aviso abre o que terminou.
  const seguiu = b.turmas.find((x) => x.id === t.id)!.ciclo !== ciclo;
  avisar(
    b,
    pessoas(t.professorId),
    {
      tipo: 'REGISTRO',
      texto: 'RESULTADO',
      ...aviso,
      rota: `/avaliacoes/${t.id}${seguiu ? `-${ciclo}` : ''}`,
    },
    u,
  );
}

/** Volta ao começo. Depois de confirmada, os alunos continuam onde estão até a nova confirmação. */
function reabrir(b: Banco, t: TurmaGravada, motivo: string, u: UsuarioSimulado): void {
  if (!pode(b, u, 'notas:reabrir')) throw new Falha(403, 'sem_permissao');
  const texto = motivo.trim();
  exigirValido(texto && texto.length <= 200);
  const etapa = etapaDe(t);
  if (etapa === 'ABERTA') throw new Falha(409, 'conflito');
  const doLivro = b.resultados.filter((r) => r.turmaId === t.id && r.ciclo === t.ciclo);
  // No mesmo objeto: `t` pode ser a leitura de um livro anterior.
  Object.assign(t.fechamento, {
    finalizada: null,
    revisada: null,
    confirmada: null,
    reaberta: t.fechamento.reaberta || etapa === 'CONFIRMADA',
    conferir: [],
    ...(doLivro.length && {
      antes: Object.fromEntries(doLivro.map((r) => [r.alunoId, r.resultado])),
    }),
  });
  b.resultados = b.resultados.filter((r) => !doLivro.includes(r));
  anotar(t, u.nome, 'FECHAMENTO_REABERTO', { livro: livroDe(b, t).nome, motivo: texto });
  darBaixa(b, chaveFechamento(t));
  avisar(
    b,
    pessoas(t.professorId),
    {
      tipo: 'REGISTRO',
      texto: 'NOTAS_REABERTAS',
      dados: { turma: t.nome, livro: livroDe(b, t).nome },
      rota: rotaNotas(t),
    },
    u,
  );
}

/** Livros fechados naquele ano e, no ano corrente, também os que estão em andamento. */
function detalheDoAno(b: Banco, a: AnoLetivo, u: UsuarioSimulado): DetalheAno {
  const anoDe = ({ fechamento: f }: TurmaGravada) =>
    (f.confirmada ? new Date(f.confirmada.em) : new Date()).getFullYear();
  return {
    ...a,
    turmas: turmasVisiveis(b, u)
      .flatMap(ciclosDe)
      .filter((t) => (emAberto(t) || t.fechamento.confirmada) && anoDe(t) === a.ano)
      .map((t) => {
        const alunos = alunosDoFechamento(b, t);
        const n = (r: Resultado | null) => alunos.filter((x) => x.resultado === r).length;
        return {
          chave: chaveDe(t),
          nome: t.nome,
          livro: livroDe(b, t).nome,
          professor: professorDe(b, t),
          etapa: etapaDe(t),
          semAvaliacao: !t.avaliacao,
          aprovados: n('APROVADO'),
          reprovados: n('REPROVADO'),
          pendentes: n(null),
        };
      }),
  };
}

function conferirAno(a: AnoLetivo): AnoLetivo {
  const doAno = (d: string) => dataValida(d) && d.slice(0, 4) === String(a.ano);
  exigirValido(
    Number.isInteger(a.ano) && a.ano >= 2000 && doAno(a.inicio) && doAno(a.fim) && a.fim > a.inicio,
  );
  return { ano: a.ano, inicio: a.inicio, fim: a.fim };
}

export function rotasAnoLetivo(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const rotaAno = /^\/api\/anos(?:\/(\d+))?$/.exec(url);
  if (rotaAno) {
    exigir('turmas:ver');
    const atual = b.anos.find((a) => a.ano === Number(rotaAno[1]));
    if (rotaAno[1] && !atual) throw new Falha(404, 'nao_encontrado');
    if (metodo === 'GET')
      return atual ? detalheDoAno(b, atual, u) : [...b.anos].sort((x, y) => y.ano - x.ano);
    exigir('ano:editar');
    if (metodo === 'POST' && !atual) {
      const novo = conferirAno(corpo as AnoLetivo);
      if (b.anos.some((a) => a.ano === novo.ano)) throw new Falha(409, 'ano_repetido');
      b.anos.push(novo);
      return novo;
    }
    if (metodo !== 'PUT' || !atual) return undefined;
    return Object.assign(atual, conferirAno({ ...(corpo as AnoLetivo), ano: atual.ano }));
  }

  const rota = /^\/api\/turmas\/([\d-]+)\/fechamento(\/reabrir)?$/.exec(url);
  if (!rota) return undefined;
  exigir('avaliacoes:ver');
  const t = porChave(turmasVisiveis(b, u), rota[1]);
  if (metodo === 'POST' && rota[2]) reabrir(b, t, (corpo as { motivo: string }).motivo, u);
  else if (metodo === 'POST') avancar(b, t, corpo as EnvioFechamento, u);
  else if (metodo !== 'GET' || rota[2]) return undefined;
  // Confirmado, o endereço da turma já aponta para o próximo livro.
  return fechamento(b, porChave(b.turmas, rota[1]), u);
}
