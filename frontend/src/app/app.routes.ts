import { Routes } from '@angular/router';
import { MENU } from './config/menu';
import { exigePermissao, exigeSessao, somenteVisitante } from './core/guards';

const pendentes: Routes = MENU.flatMap((g) => g.itens)
  .filter((i) => !i.disponivel)
  .map((i) => ({
    path: i.id,
    canActivate: [exigePermissao(`${i.id}:ver`)],
    data: { modulo: i },
    loadComponent: () =>
      import('./features/modulo-pendente/modulo-pendente').then((m) => m.ModuloPendente),
  }));

const mensagem = (tipo: string) => ({
  data: { tipo },
  loadComponent: () => import('./shared/estado').then((m) => m.PaginaEstado),
});

export const routes: Routes = [
  {
    path: 'entrar',
    canActivate: [somenteVisitante],
    loadComponent: () => import('./features/login/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [exigeSessao],
    loadComponent: () => import('./layouts/aplicacao').then((m) => m.Aplicacao),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/inicio/inicio').then((m) => m.Inicio),
      },
      { path: 'conta', loadComponent: () => import('./features/conta/conta').then((m) => m.Conta) },
      {
        path: 'materiais',
        canActivate: [exigePermissao('materiais:ver')],
        children: [
          {
            path: '',
            loadComponent: () => import('./features/materiais/materiais').then((m) => m.Materiais),
          },
          {
            path: ':id/criterios',
            canDeactivate: [(c: { podeSair: () => boolean | Promise<boolean> }) => c.podeSair()],
            loadComponent: () => import('./features/materiais/criterios').then((m) => m.Criterios),
          },
        ],
      },
      ...pendentes,
      { path: 'sem-permissao', ...mensagem('sem_permissao') },
      { path: '**', ...mensagem('nao_encontrado') },
    ],
  },
];
