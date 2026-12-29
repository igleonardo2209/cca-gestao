import { Notificacao, TipoAviso } from '../app/features/notificacoes/modelos';
import { Banco, permissoesDe, UsuarioSimulado } from './dados';

export interface NotificacaoGravada extends Notificacao {
  colaboradorId: number;
  /** O que originou o aviso. Impede repetir e permite dar baixa quando se resolve. */
  chaves: string[];
}
export type Aviso = Pick<NotificacaoGravada, 'texto' | 'dados' | 'rota'> & {
  tipo: TipoAviso;
  chaves?: string[];
};
type Quem = (u: UsuarioSimulado, b: Banco) => boolean;

/** Acesso desativado, ou pessoa desligada da escola, não entra nem recebe avisos. */
export const liberado = (b: Banco, u: UsuarioSimulado): boolean =>
  u.ativo && (u.cargo === 'PAINEL' || b.equipe.some((c) => c.id === u.colaboradorId && c.ativo));

export const comPermissao =
  (permissao: string): Quem =>
  (u, b) =>
    permissao in permissoesDe(b, u);
export const pessoas =
  (...ids: number[]): Quem =>
  (u) =>
    ids.includes(u.colaboradorId);

/** Grava um aviso para cada pessoa, menos para quem fez a ação e para quem desligou o tipo. */
export function avisar(b: Banco, para: Quem, aviso: Aviso, autor?: UsuarioSimulado): void {
  for (const u of b.usuarios) {
    if (u.cargo === 'PAINEL') continue;
    if (u === autor || !liberado(b, u) || !para(u, b) || u.avisosDesligados?.includes(aviso.tipo))
      continue;
    b.notificacoes.push({
      ...aviso,
      chaves: aviso.chaves ?? [],
      id: (b.notificacoes.at(-1)?.id ?? 0) + 1,
      colaboradorId: u.colaboradorId,
      em: new Date().toISOString(),
      lida: false,
    });
  }
}

/** O motivo do aviso acabou: sai das não lidas e pode ser avisado de novo se voltar a acontecer. */
export function darBaixa(b: Banco, chave: string, quem: Quem = () => true): void {
  const ids = new Set(b.usuarios.filter((u) => quem(u, b)).map((u) => u.colaboradorId));
  for (const n of b.notificacoes)
    if (n.chaves.includes(chave) && ids.has(n.colaboradorId)) {
      n.lida = true;
      n.chaves = n.chaves.filter((c) => c !== chave);
    }
}
/** O registro saiu do sistema: o aviso não teria o que abrir. */
export function retirarAvisos(b: Banco, chave: string): void {
  b.notificacoes = b.notificacoes.filter((n) => !n.chaves.includes(chave));
}
