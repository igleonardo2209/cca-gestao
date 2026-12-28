import {
  AcaoFechamento,
  AlunoNoFechamento,
  AnoLetivo,
  DetalheAno,
  Etapa,
  Fechamento,
  Resultado,
} from '../app/features/ano-letivo/modelos';
import { dataValida } from '../app/shared/formatos';
import { AlunoGravado, Banco, PERMISSOES, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { doAluno } from './frequencia';
import { alunosDe, resultadosDoAluno } from './notas';
import { emAberto, etapaDe, provasDe } from './regras-turma';
import { anotar, encerrar, TurmaGravada, turmasVisiveis } from './turmas';

/** Fotografia do fim do ano: não muda se o livro ou a turma mudarem depois. */
export interface ResultadoGravado {
  alunoId: number;
  turmaId: number;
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
const pode = (u: UsuarioSimulado, permissao: string) => permissao in PERMISSOES[u.cargo];
const livroDe = (b: Banco, t: TurmaGravada) => b.livros.find((l) => l.id === t.livroId)!;
const professorDe = (b: Banco, t: TurmaGravada) =>
  b.equipe.find((c) => c.id === t.professorId)!.nome;
const semResultado = (t: TurmaGravada) => !emAberto(t) && etapaDe(t) !== 'CONFIRMADA';

/** Quem termina o ano com alguma prova em recuperação é reprovado. */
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
function acaoDe(t: TurmaGravada, u: UsuarioSimulado): AcaoFechamento | null {
  if (!t.avaliacao || !emAberto(t)) return null;
  const [acao, { permissao }] = Object.entries(ACOES).find(([, a]) => a.de === etapaDe(t))! as [
    AcaoFechamento,
    { permissao: string },
  ];
  if (t.fechamento.reaberta && !pode(u, 'notas:reabrir')) return null;
  return pode(u, permissao) ? acao : null;
}

function fechamento(b: Banco, t: TurmaGravada, u: UsuarioSimulado): Fechamento {
  const livro = livroDe(b, t);
  const { conferir, ...passos } = t.fechamento;
  return {
    ...passos,
    conferir,
    etapa: etapaDe(t),
    semResultado: semResultado(t),
    livro: livro.nome,
    proximo: b.livros.find((l) => l.id === livro.proximoId)?.nome ?? null,
    alunos: alunosDoFechamento(b, t),
    acao: acaoDe(t, u),
    podeReabrir: etapaDe(t) !== 'ABERTA' && pode(u, 'notas:reabrir'),
  };
}

/**
 * Aprovado vai para o próximo livro, ou conclui a sequência; reprovado fica no mesmo.
 * Devolve falso quando não mexeu porque o aluno já seguiu outro caminho.
 */
function moverDeLivro(
  b: Banco,
  t: TurmaGravada,
  aluno: AlunoGravado,
  resultado: Resultado,
): boolean {
  const { proximoId } = livroDe(b, t);
  const p = aluno.percursos.find((x) => x.idioma === t.idioma)!;
  const aprovado = resultado === 'APROVADO';
  const livroId = aprovado && proximoId ? proximoId : t.livroId;
  const situacao = aprovado && !proximoId ? 'CONCLUIDO' : 'EM_CURSO';
  if (p.livroId === livroId && p.situacao === situacao) return true;
  const emOutra = b.turmas.some(
    (x) =>
      x.id !== t.id &&
      x.idioma === t.idioma &&
      x.vinculos.some((v) => v.alunoId === aluno.id && !v.fim),
  );
  if (emOutra || p.situacao === 'INTERROMPIDO' || ![t.livroId, proximoId].includes(p.livroId))
    return false;
  Object.assign(p, { livroId, situacao });
  return true;
}

function confirmar(b: Banco, t: TurmaGravada, alunos: AlunoNoFechamento[], por: string): void {
  const livro = livroDe(b, t);
  const em = new Date().toISOString();
  if (t.situacao === 'ATIVA') encerrar(b, t, por);
  t.fechamento.conferir = [];
  for (const { id, nome, media, resultado } of alunos) {
    const { presencas, faltas, justificadas } = doAluno(b, id, t.idioma, t.ano);
    b.resultados.push({
      alunoId: id,
      turmaId: t.id,
      ano: t.ano,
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
    anotar(aluno, por, resultado!, { livro: livro.nome, ano: String(t.ano) });
    if (!moverDeLivro(b, t, aluno, resultado!)) t.fechamento.conferir.push(nome);
  }
}

function avancar(b: Banco, t: TurmaGravada, acao: AcaoFechamento, u: UsuarioSimulado): void {
  const regra = ACOES[acao];
  exigirValido(regra);
  if (!pode(u, regra.permissao)) throw new Falha(403, 'sem_permissao');
  if (!t.avaliacao) throw new Falha(409, 'sem_avaliacao');
  if (!emAberto(t)) throw new Falha(409, 'turma_encerrada');
  if (etapaDe(t) !== regra.de) throw new Falha(409, 'conflito');
  if (acaoDe(t, u) !== acao) throw new Falha(403, 'sem_permissao');
  // Confere em todas as etapas: um aluno pode ter entrado na turma depois da anterior.
  const alunos = alunosDoFechamento(b, t);
  if (!alunos.length) throw new Falha(409, 'fechamento_sem_alunos');
  const n = alunos.filter((a) => !a.resultado).length;
  if (n) throw new Falha(409, 'fechamento_pendente', { n });
  if (acao === 'CONFIRMAR') confirmar(b, t, alunos, u.nome);
  t.fechamento[regra.campo] = { por: u.nome, em: new Date().toISOString() };
  if (acao === 'CONFIRMAR') t.fechamento.reaberta = false;
  anotar(t, u.nome, `FECHAMENTO_${acao}`);
}

/** Volta ao começo. Depois de confirmada, os alunos continuam onde estão até a nova confirmação. */
function reabrir(b: Banco, t: TurmaGravada, motivo: string, u: UsuarioSimulado): void {
  if (!pode(u, 'notas:reabrir')) throw new Falha(403, 'sem_permissao');
  const texto = motivo.trim();
  exigirValido(texto && texto.length <= 200);
  const etapa = etapaDe(t);
  if (etapa === 'ABERTA') throw new Falha(409, 'conflito');
  t.fechamento = {
    finalizada: null,
    revisada: null,
    confirmada: null,
    reaberta: t.fechamento.reaberta || etapa === 'CONFIRMADA',
    conferir: [],
  };
  b.resultados = b.resultados.filter((r) => r.turmaId !== t.id);
  anotar(t, u.nome, 'FECHAMENTO_REABERTO', { motivo: texto });
}

function detalheDoAno(b: Banco, a: AnoLetivo, u: UsuarioSimulado): DetalheAno {
  return {
    ...a,
    turmas: turmasVisiveis(b, u)
      .filter((t) => t.ano === a.ano)
      .map((t) => {
        const alunos = alunosDoFechamento(b, t);
        const n = (r: Resultado | null) => alunos.filter((x) => x.resultado === r).length;
        const sem = semResultado(t);
        return {
          id: t.id,
          nome: t.nome,
          livro: livroDe(b, t).nome,
          professor: professorDe(b, t),
          etapa: etapaDe(t),
          semResultado: sem,
          semAvaliacao: !t.avaliacao,
          aprovados: sem ? 0 : n('APROVADO'),
          reprovados: sem ? 0 : n('REPROVADO'),
          pendentes: sem ? 0 : n(null),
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

  const rota = /^\/api\/turmas\/(\d+)\/fechamento(\/reabrir)?$/.exec(url);
  if (!rota) return undefined;
  exigir('avaliacoes:ver');
  const t = turmasVisiveis(b, u).find((x) => x.id === Number(rota[1]));
  if (!t) throw new Falha(404, 'nao_encontrado');
  if (metodo === 'POST' && rota[2]) reabrir(b, t, (corpo as { motivo: string }).motivo, u);
  else if (metodo === 'POST') avancar(b, t, (corpo as { acao: AcaoFechamento }).acao, u);
  else if (metodo !== 'GET' || rota[2]) return undefined;
  return fechamento(b, t, u);
}
