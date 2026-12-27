import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessaoService } from './sessao.service';

export const exigeSessao: CanActivateFn = async (_rota, estado) => {
  const router = inject(Router);
  if (await inject(SessaoService).carregar()) return true;
  return router.createUrlTree(['/entrar'], {
    queryParams: estado.url === '/' ? {} : { voltar: estado.url },
  });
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
