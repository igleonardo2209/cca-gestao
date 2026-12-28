import { Notificacao, TipoAviso } from '../app/features/notificacoes/modelos';
import { Cargo } from '../app/core/modelos';
import { Banco, PERMISSOES, UsuarioSimulado } from './dados';

export interface NotificacaoGravada extends Notificacao {
  colaboradorId: number;
  /** O que originou o aviso. Impede repetir e permite dar baixa quando se resolve. */
  chaves: string[];
}
export type Aviso = Pick<NotificacaoGravada, 'texto' | 'dados' | 'rota'> & {
  tipo: TipoAviso;
  chaves?: string[];
};
type Quem = (u: UsuarioSimulado) => boolean;

export const comPermissao =
  (permissao: string): Quem =>
  (u) =>
    permissao in PERMISSOES[u.cargo];
export const doCargo =
  (...cargos: Cargo[]): Quem =>
  (u) =>
    cargos.includes(u.cargo);
export const pessoas =
  (...ids: number[]): Quem =>
  (u) =>
    ids.includes(u.colaboradorId);

/** Grava um aviso para cada pessoa, menos para quem fez a ação e para quem desligou o tipo. */
export function avisar(b: Banco, para: Quem, aviso: Aviso, autor?: UsuarioSimulado): void {
  for (const u of b.usuarios) {
    if (u === autor || !para(u) || u.avisosDesligados?.includes(aviso.tipo)) continue;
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
  const ids = new Set(b.usuarios.filter(quem).map((u) => u.colaboradorId));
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
