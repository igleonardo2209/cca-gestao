import { lerPaginas } from '../app/features/gerador/paginas';
import { provasDoLivro } from '../app/features/materiais/modelos';
import {
  DadosSolicitacao,
  deImpressao,
  emAberto,
  MAX_ASSUNTO,
  MAX_COPIAS,
  MAX_PAGINA,
  MAX_TEXTO,
  OpcoesSolicitacao,
  PassoSolicitacao,
  Setor,
  setorDe,
  SETORES,
  SituacaoSolicitacao,
  Solicitacao,
  TIPOS,
} from '../app/features/solicitacoes/modelos';
import { dataValida, hojeIso } from '../app/shared/formatos';
import { proximoId } from './acessos';
import { avisar, Aviso, darBaixa, pessoas } from './avisar';
import { acessoTotal } from '../app/features/usuarios/modelos';
import type { Banco, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { turmasVisiveis } from './turmas';

export interface SolicitacaoGravada extends DadosSolicitacao {
  id: number;
  autorId: number;
  por: string;
  em: string;
  situacao: SituacaoSolicitacao;
  finalizada?: boolean;
  historico: PassoSolicitacao[];
}

const chave = (s: SolicitacaoGravada) => `solicitacao:${s.id}`;
const doSetor = (setor: Setor) => (u: UsuarioSimulado) => setorDe(u.cargo) === setor;
const atende = (s: SolicitacaoGravada, u: UsuarioSimulado): boolean =>
  acessoTotal(u.cargo) || doSetor(s.setor)(u);
const cancela = (s: SolicitacaoGravada, u: UsuarioSimulado): boolean =>
  s.autorId === u.colaboradorId || u.cargo === 'ADMINISTRADOR';

const finalizavel = (s: SolicitacaoGravada): boolean =>
  !s.finalizada && (s.situacao === 'CONCLUIDA' || s.situacao === 'RECUSADA');

function completa(b: Banco, s: SolicitacaoGravada, u: UsuarioSimulado): Solicitacao {
  const { autorId, ...resto } = s;
  const livro = b.livros.find((l) => l.id === s.livroId);
  return {
    ...resto,
    livro: livro?.nome ?? '',
    turma: b.turmas.find((t) => t.id === s.turmaId)?.nome ?? '',
    temPdf: s.tipo === 'PROVA' ? !!livro?.provasPdf?.[s.prova ?? ''] : !!livro?.pdf,
    finalizada: !!s.finalizada,
    minha: autorId === u.colaboradorId,
    paraMim: doSetor(s.setor)(u),
    podeAtender: atende(s, u),
    podeCancelar: cancela(s, u),
    podeFinalizar: autorId === u.colaboradorId && finalizavel(s),
  };
}

function avisarSobre(
  b: Banco,
  s: SolicitacaoGravada,
  texto: string,
  para: Parameters<typeof avisar>[1],
  autor: UsuarioSimulado,
): void {
  const aviso: Aviso = {
    tipo: 'SOLICITACAO',
    texto,
    dados: {
      nome: autor.nome,
      solicitacao: s.tipo,
      livro: b.livros.find((l) => l.id === s.livroId)?.nome ?? '',
      prova: s.prova ?? '',
      paginas: s.paginas,
      assunto: s.assunto,
    },
    rota: `/solicitacoes/${s.id}`,
    chaves: [chave(s)],
  };
  avisar(b, para, aviso, autor);
}

function opcoes(b: Banco, u: UsuarioSimulado): OpcoesSolicitacao {
  return {
    livros: b.livros
      .filter((l) => l.disponivel)
      .map((l) => {
        const provas = provasDoLivro(l.ativo);
        return {
          id: l.id,
          nome: l.nome,
          provas,
          provasComPdf: provas.filter((p) => l.provasPdf?.[p]),
          pdf: !!l.pdf,
        };
      }),
    turmas: turmasVisiveis(b, u)
      .filter((t) => t.situacao !== 'ENCERRADA')
      .map((t) => ({ id: t.id, nome: t.nome, livroId: t.livroId })),
  };
}

/** Guarda só o que vale para o tipo: trocar o tipo no formulário não deixa resto do anterior. */
function conferir(b: Banco, d: DadosSolicitacao, u: UsuarioSimulado): DadosSolicitacao {
  exigirValido(TIPOS.includes(d?.tipo) && SETORES.includes(d.setor));
  const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const impressao = deImpressao(d.tipo);
  const livro = impressao ? b.livros.find((l) => l.id === d.livroId) : null;
  const prova = d.tipo === 'PROVA' ? d.prova : null;
  const paginas = d.tipo === 'PAGINAS' ? texto(d.paginas) : '';
  const assunto = impressao ? '' : texto(d.assunto);
  const detalhe = texto(d.detalhe);
  if (impressao) {
    exigirValido(livro);
    exigirValido(Number.isInteger(d.copias) && d.copias! >= 1 && d.copias! <= MAX_COPIAS);
    if (d.tipo === 'PROVA') exigirValido(provasDoLivro(livro!.ativo).includes(prova!));
    else exigirValido(lerPaginas(paginas, MAX_PAGINA)?.length);
  } else exigirValido(assunto && assunto.length <= MAX_ASSUNTO);
  exigirValido(detalhe.length <= MAX_TEXTO);
  exigirValido(!d.prazo || (dataValida(d.prazo) && d.prazo >= hojeIso()));
  exigirValido(!d.turmaId || turmasVisiveis(b, u).some((t) => t.id === d.turmaId));
  return {
    ...{ tipo: d.tipo, setor: d.setor, livroId: livro?.id ?? null, prova, paginas },
    ...{ copias: impressao ? d.copias : null, turmaId: d.turmaId || null, assunto, detalhe },
    ...{ prazo: d.prazo || null, urgente: d.urgente === true },
  };
}

function mudar(
  b: Banco,
  s: SolicitacaoGravada,
  situacao: SituacaoSolicitacao,
  texto: string,
  u: UsuarioSimulado,
): void {
  if (situacao === 'CANCELADA' ? !cancela(s, u) : !atende(s, u))
    throw new Falha(403, 'sem_permissao');
  exigirValido(['ANDAMENTO', 'CONCLUIDA', 'RECUSADA', 'CANCELADA'].includes(situacao));
  if (!emAberto(s.situacao) || s.situacao === situacao) throw new Falha(409, 'solicitacao_mudou');
  // Quem pediu precisa saber por que não foi atendido.
  exigirValido(texto.length <= MAX_TEXTO && (situacao !== 'RECUSADA' || texto));
  s.situacao = situacao;
  s.historico.push({ em: new Date().toISOString(), por: u.nome, acao: situacao, texto });
  // Alguém já cuidou: o aviso sai da lista dos colegas do setor.
  darBaixa(b, chave(s), doSetor(s.setor));
  const aviso = `SOLICITACAO_${situacao}`;
  if (situacao === 'CANCELADA') avisarSobre(b, s, aviso, doSetor(s.setor), u);
  if (s.autorId !== u.colaboradorId) avisarSobre(b, s, aviso, pessoas(s.autorId), u);
}

/** Devolve `undefined` quando a chamada não é deste módulo. */
export function rotasSolicitacoes(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const rota = /^\/api\/solicitacoes(?:\/(opcoes|\d+)(?:\/(situacao|mensagens|finalizar))?)?$/.exec(
    url,
  );
  if (!rota) return undefined;
  exigir('solicitacoes:ver');
  const minha = (s: SolicitacaoGravada) => s.autorId === u.colaboradorId;
  if (!rota[1]) {
    if (metodo === 'GET')
      return b.solicitacoes.filter((s) => minha(s) || atende(s, u)).map((s) => completa(b, s, u));
    if (metodo !== 'POST') return undefined;
    const em = new Date().toISOString();
    const s: SolicitacaoGravada = {
      ...conferir(b, corpo as DadosSolicitacao, u),
      ...{ id: proximoId(b.solicitacoes), autorId: u.colaboradorId, por: u.nome, em },
      situacao: 'ABERTA',
      historico: [{ em, por: u.nome, acao: 'ABERTA', texto: '' }],
    };
    b.solicitacoes.push(s);
    avisarSobre(b, s, s.urgente ? 'SOLICITACAO_URGENTE' : 'SOLICITACAO_NOVA', doSetor(s.setor), u);
    return completa(b, s, u);
  }
  if (rota[1] === 'opcoes') return metodo === 'GET' ? opcoes(b, u) : undefined;
  const s = b.solicitacoes.find((x) => x.id === Number(rota[1]));
  if (!s || !(minha(s) || atende(s, u))) throw new Falha(404, 'nao_encontrado');
  switch (`${metodo} ${rota[2] ?? ''}`) {
    case 'GET ':
      break;
    case 'PUT situacao': {
      const { situacao, texto } = corpo as { situacao: SituacaoSolicitacao; texto?: string };
      mudar(b, s, situacao, (texto ?? '').trim(), u);
      break;
    }
    case 'POST finalizar':
      if (!minha(s)) throw new Falha(403, 'sem_permissao');
      if (!finalizavel(s)) throw new Falha(409, 'solicitacao_mudou');
      s.finalizada = true;
      s.historico.push({
        ...{ em: new Date().toISOString(), por: u.nome, acao: 'FINALIZADA', texto: '' },
      });
      break;
    case 'POST mensagens': {
      const texto = String((corpo as { texto?: string }).texto ?? '').trim();
      exigirValido(texto && texto.length <= MAX_TEXTO);
      s.historico.push({ em: new Date().toISOString(), por: u.nome, acao: 'MENSAGEM', texto });
      avisarSobre(
        b,
        s,
        'SOLICITACAO_MENSAGEM',
        minha(s) ? doSetor(s.setor) : pessoas(s.autorId),
        u,
      );
      break;
    }
    default:
      return undefined;
  }
  return completa(b, s, u);
}

/** Todos os cargos podem pedir, e o cartão entra no dashboard de quem já tinha montado o seu. */
export function comSolicitacoes(b: Banco): void {
  b.solicitacoes ??= [];
  for (const { permissoes } of Object.values(b.cargos))
    if (!permissoes.includes('solicitacoes:ver')) permissoes.push('solicitacoes:ver');
  for (const { painel } of b.usuarios)
    if (painel && !painel.itens.some((i) => i.id === 'solicitacoes'))
      painel.itens.unshift({ id: 'solicitacoes', tamanho: 'G' });
}
