import {
  mdiAccountGroup,
  mdiAccountKey,
  mdiAccountMultiple,
  mdiAccountTie,
  mdiAlertOctagonOutline,
  mdiBookOpenVariant,
  mdiBullhornOutline,
  mdiCalendarMonthOutline,
  mdiCertificateOutline,
  mdiChartBox,
  mdiCheckboxMarkedOutline,
  mdiClipboardTextOutline,
  mdiClockOutline,
  mdiCogOutline,
  mdiFileSign,
  mdiForumOutline,
  mdiHumanMaleBoard,
  mdiHeadset,
  mdiImageMultipleOutline,
  mdiPalette,
  mdiPencilOutline,
  mdiPrinterOutline,
  mdiShieldCheckOutline,
  mdiTelevision,
  mdiTrophyOutline,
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
  {
    id: 'inicio',
    itens: [
      item('dashboard', mdiViewDashboard, 3, true),
      item('solicitacoes', mdiHeadset, 4, true),
    ],
  },
  {
    id: 'pessoas',
    itens: [
      item('alunos', mdiAccountMultiple, 3, true),
      item('matriculas', mdiFileSign, 4, true),
      item('professores', mdiHumanMaleBoard, 3, true),
      item('funcionarios', mdiAccountTie, 3, true),
    ],
  },
  {
    id: 'academico',
    itens: [
      item('turmas', mdiAccountGroup, 3, true),
      item('horarios', mdiClockOutline, 3, true),
      item('frequencia', mdiCheckboxMarkedOutline, 3, true),
      item('avaliacoes', mdiPencilOutline, 3, true),
      item('planejamento', mdiClipboardTextOutline, 3, true),
      item('materiais', mdiBookOpenVariant, 3, true),
      { ...item('thematic', mdiPalette, 4, true), rota: '/thematic-class' },
      { ...item('clube', mdiForumOutline, 4, true), rota: '/conversation-club' },
      item('champions', mdiTrophyOutline, 4, true),
    ],
  },
  {
    id: 'escola',
    itens: [
      item('calendario', mdiCalendarMonthOutline, 4, true),
      item('comunicados', mdiBullhornOutline, 4, true),
      item('relatorios', mdiChartBox, 4, true),
      item('documentos', mdiCertificateOutline, 4, true),
      item('gerador', mdiPrinterOutline, 4, true),
      { ...item('tv', mdiTelevision, 4, true), rota: '/paineis' },
      item('mural', mdiImageMultipleOutline, 4, true),
      item('usuarios', mdiAccountKey, 4, true),
      item('seguranca', mdiShieldCheckOutline, 4, true),
      item('falhas', mdiAlertOctagonOutline, 4, true),
      item('configuracoes', mdiCogOutline, 4, true),
    ],
  },
];
