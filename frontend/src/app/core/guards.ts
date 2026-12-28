import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessaoService } from './sessao.service';

export const exigeSessao: CanActivateFn = async (_rota, estado) => {
  const router = inject(Router);
  const sessao = await inject(SessaoService).carregar();
  if (sessao) return !sessao.trocarSenha || router.createUrlTree(['/trocar-senha']);
  return router.createUrlTree(['/entrar'], {
    queryParams: estado.url === '/' ? {} : { voltar: estado.url },
  });
};

/** Só para quem precisa trocar a senha agora; os outros usam Minha conta. */
export const exigeTroca: CanActivateFn = async () => {
  const router = inject(Router);
  const sessao = await inject(SessaoService).carregar();
  return !!sessao?.trocarSenha || router.createUrlTree([sessao ? '/' : '/entrar']);
};

export const somenteVisitante: CanActivateFn = async () => {
  const router = inject(Router);
  return (await inject(SessaoService).carregar()) ? router.createUrlTree(['/']) : true;
};

export const exigePermissao =
  (permissao: string, todos = false): CanActivateFn =>
  () => {
    const router = inject(Router);
    const sessao = inject(SessaoService);
    const pode = todos ? sessao.alcancaTodos(permissao) : sessao.pode(permissao);
    return pode || router.createUrlTree(['/sem-permissao']);
  };
