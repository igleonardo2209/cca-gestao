import {
  Comunicado,
  ComunicadoResumo,
  DadosComunicado,
  Leitura,
  PRIORIDADES,
} from '../app/features/comunicados/modelos';
import { MAX_ANEXOS } from '../app/shared/anexos.service';
import { dataValida, hojeIso } from '../app/shared/formatos';
import { anexosDe, podeAnexar } from './arquivos';
import { retirarAvisos, liberado } from './avisar';
import { Banco, permissoesDe, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';

export interface ComunicadoGravado extends DadosComunicado {
  id: number;
  autorId: number;
  por: string;
  edicao: { por: string; em: string } | null;
  leituras: { colaboradorId: number; em: string }[];
  /** Sai das telas, mas o registro fica para a auditoria. */
  excluido?: { por: string; em: string };
}

const pode = (b: Banco, u: UsuarioSimulado, p: string) => p in permissoesDe(b, u);
export const chaveComunicado = (id: number) => `comunicado:${id}`;
const publicado = (c: ComunicadoGravado) => c.publicacao <= hojeIso();

/** Do mais novo para o mais antigo. O agendado só aparece para quem publica. */
export const comunicadosVisiveis = (b: Banco, u: UsuarioSimulado): ComunicadoGravado[] =>
  pode(b, u, 'comunicados:ver')
    ? b.comunicados
        .filter((c) => !c.excluido && (publicado(c) || pode(b, u, 'comunicados:editar')))
        .sort((x, y) => y.publicacao.localeCompare(x.publicacao) || y.id - x.id)
    : [];

/** Os que a pessoa precisa conhecer: já publicados e escritos por outra. */
export const comunicadosPara = (b: Banco, u: UsuarioSimulado): ComunicadoGravado[] =>
  comunicadosVisiveis(b, u).filter((c) => publicado(c) && c.autorId !== u.colaboradorId);

const TRECHO = 160;
/** Uma linha só, cortada no fim de uma palavra. */
function trechoDe(texto: string): string {
  const linha = texto.replace(/\s+/g, ' ').trim();
  return linha.length <= TRECHO ? linha : `${linha.slice(0, TRECHO).replace(/\s+\S*$/, '')}…`;
}
const basico = (c: ComunicadoGravado, u: UsuarioSimulado) => {
  const lidoEm = c.leituras.find((l) => l.colaboradorId === u.colaboradorId)?.em ?? null;
  return {
    id: c.id,
    titulo: c.titulo,
    publicacao: c.publicacao,
    prioridade: c.prioridade,
    por: c.por,
    agendado: !publicado(c),
    meu: c.autorId === u.colaboradorId,
    lidoEm,
    mudou: !!lidoEm && !!c.edicao && lidoEm < c.edicao.em,
  };
};
const leiturasPara = (b: Banco, c: ComunicadoGravado, u: UsuarioSimulado): Leitura[] | null =>
  publicado(c) && pode(b, u, 'comunicados:leituras') ? leiturasDe(b, c) : null;

export function lerResumo(b: Banco, c: ComunicadoGravado, u: UsuarioSimulado): ComunicadoResumo {
  const leituras = leiturasPara(b, c, u);
  return {
    ...basico(c, u),
    anexos: c.anexoIds.length,
    trecho: trechoDe(c.conteudo),
    // Quem leu antes da edição ainda precisa confirmar o texto novo.
    confirmacoes: leituras && {
      lidas: leituras.filter((l) => l.em && !l.versaoAnterior).length,
      total: leituras.length,
    },
  };
}

function leiturasDe(b: Banco, c: ComunicadoGravado): Leitura[] {
  const leu = (u: UsuarioSimulado) => c.leituras.some((l) => l.colaboradorId === u.colaboradorId);
  // Quem perdeu o acesso sem ler não fica como pendente.
  return b.usuarios
    .filter(
      (u) => u.colaboradorId !== c.autorId && u.cargo !== 'PAINEL' && (liberado(b, u) || leu(u)),
    )
    .map(({ colaboradorId, nome, cargo }): Leitura => {
      const em = c.leituras.find((l) => l.colaboradorId === colaboradorId)?.em ?? null;
      return { nome, cargo, em, versaoAnterior: !!em && !!c.edicao && em < c.edicao.em };
    })
    .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
}
const ler = (b: Banco, c: ComunicadoGravado, u: UsuarioSimulado): Comunicado => ({
  ...basico(c, u),
  conteudo: c.conteudo,
  anexos: anexosDe(b, c.anexoIds),
  edicao: c.edicao,
  leituras: leiturasPara(b, c, u),
});

function conferir(
  b: Banco,
  e: DadosComunicado,
  antes: ComunicadoGravado | null,
  u: UsuarioSimulado,
): DadosComunicado {
  const titulo = e.titulo.trim();
  const conteudo = e.conteudo.trim();
  const anexoIds = [...new Set(e.anexoIds)];
  exigirValido(titulo && titulo.length <= 120 && conteudo && conteudo.length <= 5000);
  exigirValido((PRIORIDADES as readonly string[]).includes(e.prioridade));
  // Depois de publicado, a data não muda: as pessoas já receberam.
  exigirValido(
    antes && publicado(antes)
      ? e.publicacao === antes.publicacao
      : dataValida(e.publicacao) && e.publicacao >= hojeIso(),
  );
  exigirValido(
    anexoIds.length <= MAX_ANEXOS &&
      anexoIds.every((id) => podeAnexar(b, id, antes?.anexoIds ?? [], u)),
  );
  return { titulo, conteudo, publicacao: e.publicacao, prioridade: e.prioridade, anexoIds };
}

export function rotasComunicados(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const rota = /^\/api\/comunicados(?:\/(\d+)(\/leitura)?)?$/.exec(url);
  if (!rota) return undefined;
  exigir('comunicados:ver');
  const agora = () => new Date().toISOString();
  if (!rota[1]) {
    if (metodo === 'GET') return comunicadosVisiveis(b, u).map((c) => lerResumo(b, c, u));
    exigir('comunicados:editar');
    if (metodo !== 'POST') return undefined;
    const novo: ComunicadoGravado = {
      ...conferir(b, corpo as DadosComunicado, null, u),
      id: Math.max(0, ...b.comunicados.map((c) => c.id)) + 1,
      autorId: u.colaboradorId,
      por: u.nome,
      edicao: null,
      leituras: [],
    };
    b.comunicados.push(novo);
    return ler(b, novo, u);
  }
  const c = comunicadosVisiveis(b, u).find((x) => x.id === Number(rota[1]));
  if (!c) throw new Falha(404, 'nao_encontrado');
  if (rota[2]) {
    if (metodo !== 'POST') return undefined;
    if (!publicado(c) || c.autorId === u.colaboradorId) throw new Falha(409, 'conflito');
    const minha = c.leituras.find((l) => l.colaboradorId === u.colaboradorId);
    // Confirmar de novo só muda a hora se o texto mudou depois.
    if (!minha) c.leituras.push({ colaboradorId: u.colaboradorId, em: agora() });
    else if (c.edicao && minha.em < c.edicao.em) minha.em = agora();
    for (const n of b.notificacoes)
      if (n.colaboradorId === u.colaboradorId && n.chaves.includes(chaveComunicado(c.id)))
        n.lida = true;
    return ler(b, c, u);
  }
  if (metodo === 'GET') return ler(b, c, u);
  exigir('comunicados:editar');
  if (metodo === 'PUT') {
    const jaSaiu = publicado(c);
    Object.assign(c, conferir(b, corpo as DadosComunicado, c, u));
    if (jaSaiu) c.edicao = { por: u.nome, em: agora() };
    return ler(b, c, u);
  }
  if (metodo === 'DELETE') {
    c.excluido = { por: u.nome, em: agora() };
    retirarAvisos(b, chaveComunicado(c.id));
    return {};
  }
  return undefined;
}
