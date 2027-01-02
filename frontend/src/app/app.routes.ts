import { Routes } from '@angular/router';
import { MENU } from './config/menu';
import {
  exigePermissao,
  exigeSessao,
  exigeTelaTv,
  exigeTroca,
  somenteVisitante,
} from './core/guards';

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

type ComSaida = { podeSair: () => boolean | Promise<boolean> };
const confirmaSaida = [(c: ComSaida) => c.podeSair()];

const equipe = (tipo: 'professores' | 'funcionarios') => ({
  path: tipo,
  canActivate: [exigePermissao(`${tipo}:ver`)],
  data: { tipo },
  children: [
    {
      path: '',
      data: { tipo },
      loadComponent: () => import('./features/equipe/equipe').then((m) => m.Equipe),
    },
    ...['novo', ':id/editar'].map((path) => ({
      path,
      data: { tipo },
      canActivate: [exigePermissao(`${tipo}:editar`)],
      canDeactivate: confirmaSaida,
      loadComponent: () =>
        import('./features/equipe/colaborador-form').then((m) => m.ColaboradorForm),
    })),
    {
      path: ':id',
      data: { tipo },
      loadComponent: () => import('./features/equipe/colaborador').then((m) => m.FichaColaborador),
    },
  ],
});

export const routes: Routes = [
  {
    path: 'entrar',
    canActivate: [somenteVisitante],
    loadComponent: () => import('./features/login/login').then((m) => m.Login),
  },
  {
    path: 'trocar-senha',
    canActivate: [exigeTroca],
    loadComponent: () => import('./features/conta/trocar-senha').then((m) => m.TrocarSenha),
  },
  {
    // Fora do menu e do cabeçalho: ocupa a tela inteira.
    path: 'paineis/tela',
    canActivate: [exigeTelaTv],
    loadComponent: () => import('./features/tv/tela-tv').then((m) => m.PaginaTelaTv),
  },
  {
    path: '',
    canActivate: [exigeSessao],
    loadComponent: () => import('./layouts/aplicacao').then((m) => m.Aplicacao),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        canDeactivate: confirmaSaida,
        loadComponent: () => import('./features/painel/painel').then((m) => m.PaginaPainel),
      },
      {
        path: 'aniversariantes',
        loadComponent: () =>
          import('./features/painel/aniversariantes').then((m) => m.Aniversariantes),
      },
      {
        path: 'duvidas',
        loadComponent: () => import('./features/duvidas/duvidas').then((m) => m.Duvidas),
      },
      { path: 'conta', loadComponent: () => import('./features/conta/conta').then((m) => m.Conta) },
      {
        // Antes de `materiais`, que pede outra permissão.
        path: 'materiais/solicitacao-de-livro',
        canActivate: [exigePermissao('matriculas:editar')],
        loadComponent: () =>
          import('./features/proximo-livro/proximo-livro').then((m) => m.ProximoLivro),
      },
      {
        path: 'materiais',
        canActivate: [exigePermissao('materiais:ver')],
        children: [
          {
            path: '',
            loadComponent: () => import('./features/materiais/livros').then((m) => m.Livros),
          },
          {
            path: ':id',
            canDeactivate: confirmaSaida,
            loadComponent: () => import('./features/materiais/livro').then((m) => m.PaginaLivro),
          },
        ],
      },
      {
        path: 'alunos',
        canActivate: [exigePermissao('alunos:ver')],
        children: [
          {
            path: '',
            loadComponent: () => import('./features/alunos/alunos').then((m) => m.Alunos),
          },
          {
            path: 'em-risco',
            canActivate: [exigePermissao('avaliacoes:ver')],
            loadComponent: () => import('./features/painel/riscos').then((m) => m.Riscos),
          },
          {
            path: 'importacao',
            canActivate: [exigePermissao('alunos:editar')],
            loadComponent: () => import('./features/alunos/importacao').then((m) => m.Importacao),
          },
          {
            path: 'responsaveis',
            canActivate: [exigePermissao('alunos:ver', true)],
            loadComponent: () =>
              import('./features/alunos/responsaveis').then((m) => m.Responsaveis),
          },
          {
            path: 'responsaveis/:id',
            canActivate: [exigePermissao('alunos:editar')],
            canDeactivate: confirmaSaida,
            loadComponent: () =>
              import('./features/alunos/responsavel').then((m) => m.PaginaResponsavel),
          },
          ...['novo', ':id/editar'].map((path) => ({
            path,
            canActivate: [exigePermissao('alunos:editar')],
            canDeactivate: confirmaSaida,
            loadComponent: () => import('./features/alunos/aluno-form').then((m) => m.AlunoForm),
          })),
          {
            path: ':id',
            loadComponent: () => import('./features/alunos/aluno').then((m) => m.FichaAluno),
          },
        ],
      },
      equipe('professores'),
      equipe('funcionarios'),
      {
        path: 'turmas',
        canActivate: [exigePermissao('turmas:ver')],
        children: [
          {
            path: '',
            loadComponent: () => import('./features/turmas/turmas').then((m) => m.Turmas),
          },
          ...['nova', ':id/editar'].map((path) => ({
            path,
            canActivate: [exigePermissao('turmas:editar')],
            canDeactivate: confirmaSaida,
            loadComponent: () => import('./features/turmas/turma-form').then((m) => m.TurmaForm),
          })),
          {
            path: ':id',
            loadComponent: () => import('./features/turmas/turma').then((m) => m.FichaTurma),
          },
        ],
      },
      {
        path: 'horarios',
        canActivate: [exigePermissao('horarios:ver')],
        loadComponent: () => import('./features/horarios/horarios').then((m) => m.Horarios),
      },
      {
        path: 'frequencia',
        canActivate: [exigePermissao('frequencia:ver')],
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./features/frequencia/frequencia').then((m) => m.PainelDeFrequencia),
          },
          {
            path: 'reposicoes',
            loadComponent: () =>
              import('./features/reposicoes/reposicoes').then((m) => m.Reposicoes),
          },
          {
            path: ':turmaId',
            loadComponent: () =>
              import('./features/frequencia/aulas').then((m) => m.AulasDeUmaTurma),
          },
          {
            path: ':turmaId/:data',
            canDeactivate: confirmaSaida,
            loadComponent: () => import('./features/frequencia/aula').then((m) => m.PaginaAula),
          },
        ],
      },
      {
        path: 'avaliacoes',
        canActivate: [exigePermissao('avaliacoes:ver')],
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./features/avaliacoes/avaliacoes').then((m) => m.PainelDeNotas),
          },
          {
            path: 'ano-letivo',
            loadComponent: () =>
              import('./features/ano-letivo/ano-letivo').then((m) => m.PaginaAnoLetivo),
          },
          {
            path: ':turmaId',
            loadComponent: () =>
              import('./features/avaliacoes/notas-turma').then((m) => m.NotasDeUmaTurma),
          },
          {
            path: ':turmaId/boletim/:alunoId',
            canDeactivate: confirmaSaida,
            loadComponent: () =>
              import('./features/avaliacoes/boletim').then((m) => m.PaginaBoletim),
          },
          {
            path: ':turmaId/:prova',
            canDeactivate: confirmaSaida,
            loadComponent: () =>
              import('./features/avaliacoes/lancamento').then((m) => m.LancamentoDeNotas),
          },
        ],
      },
      {
        path: 'planejamento',
        canActivate: [exigePermissao('planejamento:ver')],
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./features/planejamento/semana').then((m) => m.SemanaDePlanejamento),
          },
          {
            path: ':turmaId/:data',
            canDeactivate: confirmaSaida,
            loadComponent: () => import('./features/planejamento/plano').then((m) => m.PaginaPlano),
          },
        ],
      },
      {
        path: 'calendario',
        canActivate: [exigePermissao('calendario:ver')],
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./features/calendario/calendario').then((m) => m.Calendario),
          },
          ...['novo', 'evento/:id/editar'].map((path) => ({
            path,
            canActivate: [exigePermissao('calendario:editar')],
            canDeactivate: confirmaSaida,
            loadComponent: () =>
              import('./features/calendario/evento-form').then((m) => m.EventoForm),
          })),
          {
            path: 'evento/:id',
            loadComponent: () => import('./features/calendario/evento').then((m) => m.PaginaEvento),
          },
        ],
      },
      {
        path: 'relatorios',
        canActivate: [exigePermissao('relatorios:ver')],
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./features/relatorios/relatorios').then((m) => m.Relatorios),
          },
          {
            path: ':id',
            loadComponent: () =>
              import('./features/relatorios/relatorio').then((m) => m.PaginaRelatorio),
          },
        ],
      },
      {
        path: 'solicitacoes',
        canActivate: [exigePermissao('solicitacoes:ver')],
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./features/solicitacoes/solicitacoes').then((m) => m.PaginaSolicitacoes),
          },
          {
            path: 'nova',
            canDeactivate: confirmaSaida,
            loadComponent: () =>
              import('./features/solicitacoes/nova-solicitacao').then(
                (m) => m.PaginaNovaSolicitacao,
              ),
          },
          {
            path: ':id',
            loadComponent: () =>
              import('./features/solicitacoes/solicitacao').then((m) => m.PaginaSolicitacao),
          },
        ],
      },
      {
        path: 'gerador',
        canActivate: [exigePermissao('gerador:ver')],
        loadComponent: () => import('./features/gerador/gerador').then((m) => m.PaginaGerador),
      },
      {
        path: 'paineis',
        canActivate: [exigePermissao('tv:ver')],
        canDeactivate: confirmaSaida,
        loadComponent: () => import('./features/tv/tv').then((m) => m.PaginaPaineis),
      },
      {
        path: 'champions/historico',
        canActivate: [exigePermissao('champions:ver')],
        loadComponent: () =>
          import('./features/champions/historico').then((m) => m.PaginaHistoricoChampions),
      },
      {
        path: 'champions/lancar',
        canActivate: [exigePermissao('champions:lancar')],
        canDeactivate: confirmaSaida,
        loadComponent: () =>
          import('./features/champions/lancar').then((m) => m.PaginaLancarPontos),
      },
      {
        path: 'champions',
        canActivate: [exigePermissao('champions:ver')],
        loadComponent: () =>
          import('./features/champions/champions').then((m) => m.PaginaChampions),
      },
      {
        path: 'thematic-class',
        canActivate: [exigePermissao('thematic:ver')],
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./features/thematic/thematic').then((m) => m.PaginaThematic),
          },
          {
            path: ':id',
            canDeactivate: confirmaSaida,
            loadComponent: () => import('./features/thematic/folha').then((m) => m.PaginaFolha),
          },
        ],
      },
      {
        path: 'conversation-club',
        canActivate: [exigePermissao('clube:ver')],
        children: [
          {
            path: '',
            loadComponent: () => import('./features/clube/clube').then((m) => m.PaginaClube),
          },
          {
            path: ':id',
            loadComponent: () => import('./features/clube/encontro').then((m) => m.PaginaEncontro),
          },
        ],
      },
      {
        path: 'mural',
        canActivate: [exigePermissao('mural:ver')],
        loadComponent: () => import('./features/mural/mural').then((m) => m.PaginaMural),
      },
      {
        path: 'comunicados',
        canActivate: [exigePermissao('comunicados:ver')],
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./features/comunicados/comunicados').then((m) => m.PaginaComunicados),
          },
          ...['novo', ':id/editar'].map((path) => ({
            path,
            canActivate: [exigePermissao('comunicados:editar')],
            canDeactivate: confirmaSaida,
            loadComponent: () =>
              import('./features/comunicados/comunicado-form').then((m) => m.ComunicadoForm),
          })),
          {
            path: ':id',
            loadComponent: () =>
              import('./features/comunicados/comunicado').then((m) => m.PaginaComunicado),
          },
        ],
      },
      {
        path: 'notificacoes',
        loadComponent: () =>
          import('./features/notificacoes/notificacoes').then((m) => m.PaginaNotificacoes),
      },
      {
        path: 'matriculas',
        canActivate: [exigePermissao('matriculas:ver')],
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./features/matriculas/matriculas').then((m) => m.Matriculas),
          },
          {
            path: 'novo',
            canActivate: [exigePermissao('matriculas:editar')],
            canDeactivate: confirmaSaida,
            loadComponent: () =>
              import('./features/matriculas/novo-contrato').then((m) => m.NovoContrato),
          },
          {
            path: ':id',
            loadComponent: () =>
              import('./features/matriculas/contrato').then((m) => m.PaginaContrato),
          },
        ],
      },
      {
        path: 'documentos',
        canActivate: [exigePermissao('documentos:ver')],
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./features/documentos/documentos').then((m) => m.Documentos),
          },
          {
            path: 'novo',
            loadComponent: () =>
              import('./features/documentos/emitir').then((m) => m.EmitirDocumento),
          },
          {
            path: ':id',
            loadComponent: () =>
              import('./features/documentos/documento').then((m) => m.PaginaDocumento),
          },
        ],
      },
      {
        path: 'usuarios',
        canActivate: [exigePermissao('usuarios:ver')],
        children: [
          {
            path: '',
            loadComponent: () => import('./features/usuarios/usuarios').then((m) => m.Usuarios),
          },
          {
            path: 'novo',
            canDeactivate: confirmaSaida,
            loadComponent: () =>
              import('./features/usuarios/usuario-form').then((m) => m.UsuarioForm),
          },
          { path: 'permissoes', pathMatch: 'full', redirectTo: 'permissoes/COORDENACAO' },
          {
            path: 'permissoes/:cargo',
            canDeactivate: confirmaSaida,
            loadComponent: () =>
              import('./features/usuarios/permissoes').then((m) => m.PaginaPermissoes),
          },
          {
            path: ':id',
            canDeactivate: confirmaSaida,
            loadComponent: () => import('./features/usuarios/usuario').then((m) => m.PaginaUsuario),
          },
        ],
      },
      {
        path: 'configuracoes',
        canActivate: [exigePermissao('configuracoes:ver')],
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./features/configuracoes/configuracoes').then((m) => m.Configuracoes),
          },
          {
            path: 'instituicao',
            canDeactivate: confirmaSaida,
            loadComponent: () =>
              import('./features/configuracoes/instituicao').then((m) => m.PaginaInstituicao),
          },
          {
            path: 'documentos',
            canDeactivate: confirmaSaida,
            loadComponent: () =>
              import('./features/configuracoes/documentos').then((m) => m.PaginaDocumentos),
          },
          {
            path: 'contrato',
            canDeactivate: confirmaSaida,
            loadComponent: () =>
              import('./features/configuracoes/contrato').then((m) => m.PaginaTextoContrato),
          },
          {
            path: 'idiomas',
            canDeactivate: confirmaSaida,
            loadComponent: () =>
              import('./features/configuracoes/idiomas').then((m) => m.PaginaIdiomas),
          },
          ...(['regras', 'seguranca'] as const).map((secao) => ({
            path: secao,
            data: { secao },
            canDeactivate: confirmaSaida,
            loadComponent: () =>
              import('./features/configuracoes/numeros').then((m) => m.PaginaNumeros),
          })),
        ],
      },
      {
        path: 'falhas',
        canActivate: [exigePermissao('falhas:ver')],
        loadComponent: () => import('./features/falhas/falhas').then((m) => m.Falhas),
      },
      {
        path: 'seguranca',
        canActivate: [exigePermissao('seguranca:ver')],
        children: [
          {
            path: '',
            loadComponent: () => import('./features/seguranca/seguranca').then((m) => m.Seguranca),
          },
          {
            path: 'auditoria',
            loadComponent: () => import('./features/seguranca/auditoria').then((m) => m.Auditoria),
          },
          {
            path: 'acessos',
            loadComponent: () => import('./features/seguranca/acessos').then((m) => m.Acessos),
          },
          {
            path: 'backups',
            loadComponent: () => import('./features/seguranca/backups').then((m) => m.Backups),
          },
          {
            path: 'lgpd',
            loadComponent: () => import('./features/seguranca/lgpd').then((m) => m.Lgpd),
          },
          {
            path: 'lgpd/novo',
            loadComponent: () =>
              import('./features/seguranca/novo-pedido').then((m) => m.NovoPedidoLgpd),
          },
          {
            path: 'lgpd/:id',
            loadComponent: () => import('./features/seguranca/pedido').then((m) => m.PedidoPagina),
          },
          {
            path: 'sessoes',
            loadComponent: () => import('./features/seguranca/sessoes').then((m) => m.Sessoes),
          },
        ],
      },
      ...pendentes,
      { path: 'sem-permissao', ...mensagem('sem_permissao') },
      { path: '**', ...mensagem('nao_encontrado') },
    ],
  },
];
