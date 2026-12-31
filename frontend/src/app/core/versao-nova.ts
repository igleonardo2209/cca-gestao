import { NavigationError } from '@angular/router';

const CHAVE = 'CCA_VERSAO_NOVA';
const ESPERA = 30_000;

/** As mensagens do Chrome, do Safari e do Firefox para um pedaço do sistema que não veio. */
const NAO_VEIO = /dynamically imported module|importing a module script/i;

export const pedacoNaoVeio = (e: unknown): boolean =>
  e instanceof Error && NAO_VEIO.test(e.message);

let recarregando = false;
/** A falha já está resolvida: a página nova vem a caminho. */
export const versaoNovaACaminho = (): boolean => recarregando;

/**
 * Quem estava com o sistema aberto durante uma atualização tem telas que não existem mais no
 * servidor. A página recarrega já na tela pedida, uma vez só: se falhar de novo, o motivo é outro.
 */
export function abrirVersaoNova(
  e: Pick<NavigationError, 'error' | 'url'>,
  ir = (url: string) => location.assign(url),
  agora = Date.now(),
): boolean {
  if (!pedacoNaoVeio(e.error) || !navigator.onLine) return false;
  if (agora - Number(sessionStorage.getItem(CHAVE) ?? 0) < ESPERA) return false;
  sessionStorage.setItem(CHAVE, String(agora));
  recarregando = true;
  ir(e.url);
  return true;
}
