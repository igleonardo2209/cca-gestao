import {
  mdiAccountGroup,
  mdiAccountKey,
  mdiAccountTie,
  mdiBookOpenPageVariant,
  mdiBullhorn,
  mdiCalendarMonth,
  mdiCertificate,
  mdiChartBar,
  mdiCheckboxMarkedCirclePlusOutline,
  mdiClipboardTextClock,
  mdiClockOutline,
  mdiCog,
  mdiGoogleClassroom,
  mdiHumanMaleBoard,
  mdiImageMultiple,
  mdiPencilRuler,
  mdiShieldCheck,
  mdiTrophy,
  mdiViewDashboard,
} from '@mdi/js';

export interface ItemMenu {
  /** Chave de tradução (`modulos.<id>`) e prefixo da permissão (`<id>:ver`). */
  id: string;
  rota: string;
  icone: string;
  /** Fase do PROJECT_PLAN.md em que o módulo fica pronto. */
  fase: 3 | 4;
  /** Já tem tela própria nesta fase. */
  disponivel?: boolean;
}
export interface GrupoMenu {
  id: string;
  itens: ItemMenu[];
}

const item = (id: string, icone: string, fase: 3 | 4, disponivel = false): ItemMenu => ({
  id,
  rota: `/${id}`,
  icone,
  fase,
  disponivel,
});

export const MENU: GrupoMenu[] = [
  { id: 'inicio', itens: [item('dashboard', mdiViewDashboard, 3, true)] },
  {
    id: 'pessoas',
    itens: [
      item('alunos', mdiAccountGroup, 3, true),
      item('professores', mdiHumanMaleBoard, 3, true),
      item('funcionarios', mdiAccountTie, 3, true),
    ],
  },
  {
    id: 'academico',
    itens: [
      item('turmas', mdiGoogleClassroom, 3, true),
      item('horarios', mdiClockOutline, 3, true),
      item('frequencia', mdiCheckboxMarkedCirclePlusOutline, 3, true),
      item('avaliacoes', mdiPencilRuler, 3, true),
      item('planejamento', mdiClipboardTextClock, 3, true),
      item('materiais', mdiBookOpenPageVariant, 3, true),
    ],
  },
  {
    id: 'escola',
    itens: [
      item('calendario', mdiCalendarMonth, 4, true),
      item('comunicados', mdiBullhorn, 4, true),
      item('mural', mdiImageMultiple, 4, true),
      item('champions', mdiTrophy, 4),
    ],
  },
  {
    id: 'documentos',
    itens: [item('documentos', mdiCertificate, 4, true), item('relatorios', mdiChartBar, 4, true)],
  },
  {
    id: 'administracao',
    itens: [
      item('usuarios', mdiAccountKey, 4, true),
      item('configuracoes', mdiCog, 4, true),
      item('seguranca', mdiShieldCheck, 4),
    ],
  },
];
