import {
  mdiAccountCircle,
  mdiTelevision,
  mdiTrophyOutline,
  mdiForumOutline,
  mdiPalette,
  mdiBookArrowRightOutline,
  mdiBookOpenVariant,
  mdiAccountGroup,
  mdiCalendarMonth,
  mdiCertificate,
  mdiCheckboxMarkedCirclePlusOutline,
  mdiClipboardTextClock,
  mdiCog,
  mdiFileSign,
  mdiFlagCheckered,
  mdiGoogleClassroom,
  mdiHeadset,
  mdiHumanMaleBoard,
  mdiMenu,
  mdiPencilRuler,
  mdiViewDashboard,
} from '@mdi/js';
import { MENU } from '../../config/menu';
import { Cargo, Escopo } from '../../core/modelos';
import { setorDe } from '../solicitacoes/modelos';

interface RegraParada {
  /** Tela onde fica; vazio vale para qualquer uma. */
  rota?: string;
  /** Seletores do que destacar, em ordem de preferência. O texto é `tutorial.<assunto>_<n>`. */
  alvo: string[];
  permissao?: string;
  /** `true`: só para quem atende solicitações; `false`: só para quem apenas pede. */
  atende?: boolean;
}
interface Regra {
  id: string;
  icone: string;
  /** Só para quem alcança isto. */
  alcance?: [permissao: string, escopo: Escopo];
  paradas: RegraParada[];
}
export interface Parada {
  assunto: string;
  /** Chave de tradução. */
  texto: string;
  rota?: string;
  alvo: string[];
}
export interface Assunto {
  id: string;
  icone: string;
  paradas: Parada[];
}

/** Antes do primeiro cadastro, o passeio mostra onde a lista vai aparecer. */
const VAZIO = 'main cca-estado[tipo="vazio"]';

const ASSUNTOS: Regra[] = [
  {
    id: 'menu',
    icone: mdiMenu,
    paradas: [
      { alvo: ['aside nav', 'header > button:first-child'] },
      { alvo: ['cca-busca-geral'] },
      { alvo: ['cca-sino'] },
      { alvo: ['header .aparencia'] },
      { alvo: ['header .usuario'] },
      { alvo: ['aside a.ajuda', 'header > button:first-child'] },
    ],
  },
  {
    id: 'aula',
    icone: mdiHumanMaleBoard,
    alcance: ['chamada:registrar', 'PROPRIAS_TURMAS'],
    paradas: [
      { rota: '/dashboard', alvo: ['cca-proxima-aula'] },
      { rota: '/frequencia', alvo: ['main li:first-child > cca-cartao-turma', VAZIO] },
    ],
  },
  {
    id: 'dashboard',
    icone: mdiViewDashboard,
    alcance: ['alunos:ver', 'TODOS'],
    paradas: [
      { rota: '/dashboard', alvo: ['.painel-grade > .P:nth-child(-n + 5)', '.painel-grade > .P'] },
      { rota: '/dashboard', alvo: ['main button[aria-controls="filtros"]'] },
      { rota: '/dashboard', alvo: ['main .personalizar'] },
    ],
  },
  {
    id: 'solicitacoes',
    icone: mdiHeadset,
    paradas: [
      { rota: '/solicitacoes', alvo: ['main a[href$="/solicitacoes/nova"]'] },
      { rota: '/solicitacoes', alvo: ['main cca-numeros-solicitacoes'], atende: true },
      { rota: '/solicitacoes', alvo: ['main section.cartao:first-of-type'], atende: true },
      { rota: '/solicitacoes', alvo: ['main cca-botao-som'], atende: true },
      { rota: '/solicitacoes', alvo: ['main section.cartao:first-of-type'], atende: false },
    ],
  },
  {
    id: 'pessoas',
    icone: mdiAccountGroup,
    paradas: [
      { rota: '/alunos', alvo: ['main a[href$="/alunos/novo"]'], permissao: 'alunos:editar' },
      { rota: '/alunos', alvo: ['main a[href$="/alunos/importacao"]'], permissao: 'alunos:editar' },
      { rota: '/alunos', alvo: ['main li:first-child cca-cartao-aluno', VAZIO] },
      {
        rota: '/alunos',
        alvo: ['main a[href$="/alunos/responsaveis"]'],
        permissao: 'alunos:editar',
      },
      { rota: '/alunos', alvo: ['main a[href$="/alunos/em-risco"]'], permissao: 'avaliacoes:ver' },
      { rota: '/professores', alvo: ['main li:first-child cca-cartao-colaborador', VAZIO] },
      { rota: '/funcionarios', alvo: ['main li:first-child cca-cartao-colaborador', VAZIO] },
    ],
  },
  {
    id: 'matriculas',
    icone: mdiFileSign,
    paradas: [
      {
        rota: '/matriculas',
        alvo: ['main a[href$="/matriculas/novo"]'],
        permissao: 'matriculas:editar',
      },
      {
        rota: '/matriculas',
        alvo: ['main .numeros', 'main section[aria-labelledby="titulo-renovar"]'],
      },
      {
        rota: '/matriculas',
        alvo: ['main section[aria-labelledby="titulo-contratos"]'],
        permissao: 'matriculas:editar',
      },
    ],
  },
  {
    id: 'turmas',
    icone: mdiGoogleClassroom,
    paradas: [
      { rota: '/turmas', alvo: ['main a[href$="/turmas/nova"]'], permissao: 'turmas:editar' },
      { rota: '/turmas', alvo: ['main li:first-child > cca-cartao-turma', VAZIO] },
      { rota: '/horarios', alvo: ['main cca-todas-as-aulas', 'main .grade-semana'] },
    ],
  },
  {
    id: 'materiais',
    icone: mdiBookOpenVariant,
    paradas: [
      { rota: '/materiais', alvo: ['main section.cartao:first-of-type'] },
      { rota: '/materiais', alvo: ['main cca-tabela tbody tr:first-child', 'main cca-tabela'] },
      {
        rota: '/materiais',
        alvo: ['main cca-tabela tbody tr:first-child', 'main cca-tabela'],
        permissao: 'materiais:pdf',
      },
      {
        rota: '/materiais',
        alvo: ['main a[href$="/materiais/novo"]'],
        permissao: 'materiais:editar',
      },
    ],
  },
  {
    id: 'livros',
    icone: mdiBookArrowRightOutline,
    alcance: ['matriculas:editar', 'TODOS'],
    paradas: [
      { rota: '/dashboard', alvo: ['main cca-cartao-proximo-livro .topo'] },
      { rota: '/materiais', alvo: ['main a[href$="/materiais/solicitacao-de-livro"]'] },
      { rota: '/materiais/solicitacao-de-livro', alvo: ['main .numeros'] },
      {
        rota: '/materiais/solicitacao-de-livro',
        // Sem ninguém na lista, mostra onde ela aparece.
        alvo: ['main cca-tabela tbody tr:first-child button', 'main .numeros'],
      },
    ],
  },
  {
    id: 'frequencia',
    icone: mdiCheckboxMarkedCirclePlusOutline,
    paradas: [
      { rota: '/frequencia', alvo: ['main section.pilha:last-of-type'] },
      { rota: '/frequencia', alvo: ['main a[href$="/frequencia/reposicoes"]'] },
      {
        rota: '/frequencia',
        alvo: ['main section.cartao:first-of-type'],
        permissao: 'chamada:aprovar',
      },
    ],
  },
  {
    id: 'notas',
    icone: mdiPencilRuler,
    paradas: [
      {
        rota: '/avaliacoes',
        alvo: ['main li:first-child > cca-cartao-turma', VAZIO],
        permissao: 'notas:lancar',
      },
      { rota: '/avaliacoes', alvo: ['main li:first-child > cca-cartao-turma', VAZIO] },
      { rota: '/avaliacoes', alvo: ['main section.pilha:last-of-type'] },
      { rota: '/avaliacoes', alvo: ['main a[href$="/avaliacoes/ano-letivo"]'] },
    ],
  },
  {
    id: 'thematic',
    icone: mdiPalette,
    paradas: [
      {
        rota: '/thematic-class',
        alvo: ['main cca-cabecalho-pagina .acoes button'],
        permissao: 'thematic:marcar',
      },
      { rota: '/thematic-class', alvo: ['main section[aria-labelledby="titulo-proximas"]'] },
      {
        rota: '/thematic-class',
        alvo: ['main section[aria-labelledby="titulo-proximas"]'],
        permissao: 'thematic:marcar',
      },
    ],
  },
  {
    id: 'clube',
    icone: mdiForumOutline,
    paradas: [
      {
        rota: '/conversation-club',
        alvo: ['main cca-cabecalho-pagina .acoes button'],
        permissao: 'clube:marcar',
      },
      { rota: '/conversation-club', alvo: ['main section.cartao:first-of-type'] },
      { rota: '/conversation-club', alvo: ['main section.cartao:first-of-type'] },
    ],
  },
  {
    id: 'champions',
    icone: mdiTrophyOutline,
    paradas: [
      { rota: '/champions', alvo: ['main section.como'] },
      {
        rota: '/champions',
        alvo: ['main section.como > .linha button'],
        permissao: 'champions:editar',
      },
      {
        rota: '/champions',
        alvo: ['main a[href$="/champions/lancar"]'],
        permissao: 'champions:lancar',
      },
      { rota: '/champions/lancar', alvo: ['main .semana'], permissao: 'champions:lancar' },
      {
        rota: '/champions/lancar',
        alvo: ['main section.cartao .fichas', 'main section.cartao'],
        permissao: 'champions:lancar',
      },
      { rota: '/champions', alvo: ['main cca-lista-pontos section.dia:first-of-type', VAZIO] },
      { rota: '/champions', alvo: ['main a[href$="/champions/historico"]'] },
      {
        rota: '/champions',
        alvo: [
          'main section.cartao:last-of-type li:first-child',
          'main section.cartao:last-of-type',
        ],
      },
      { rota: '/champions', alvo: ['main a[href*="/paineis/tela"]'], permissao: 'tv:ver' },
    ],
  },
  {
    id: 'planejamento',
    icone: mdiClipboardTextClock,
    paradas: [
      { rota: '/planejamento', alvo: ['main cca-pendencias-plano'] },
      {
        rota: '/planejamento',
        alvo: ['main cca-pendencias-plano ~ section.pilha'],
        permissao: 'planejamento:editar',
      },
      {
        rota: '/planejamento',
        alvo: ['main cca-pendencias-plano ~ section.pilha'],
        permissao: 'planejamento:comentar',
      },
    ],
  },
  {
    id: 'escola',
    icone: mdiCalendarMonth,
    paradas: [
      { rota: '/calendario', alvo: ['main .visoes'] },
      {
        rota: '/calendario',
        alvo: ['main a[href*="/calendario/novo"]'],
        permissao: 'calendario:editar',
      },
      { rota: '/comunicados', alvo: ['main cca-lista-comunicados', VAZIO] },
      {
        rota: '/comunicados',
        alvo: ['main a[href$="/comunicados/novo"]'],
        permissao: 'comunicados:editar',
      },
      { rota: '/notificacoes', alvo: ['main cca-filtro-rapido'] },
      { rota: '/mural', alvo: ['main section.cartao:first-of-type', VAZIO] },
    ],
  },
  {
    id: 'paineis',
    icone: mdiTelevision,
    paradas: [
      { rota: '/paineis', alvo: ['main form.cartao'] },
      { rota: '/paineis', alvo: ['main section.cartao:first-of-type'] },
      { rota: '/paineis', alvo: ['main cca-cabecalho-pagina a[href$="/paineis/tela"]'] },
    ],
  },
  {
    id: 'documentos',
    icone: mdiCertificate,
    paradas: [
      { rota: '/documentos', alvo: ['main a[href$="/documentos/novo"]'] },
      { rota: '/relatorios', alvo: ['main section.cartao:first-of-type'] },
      { rota: '/gerador', alvo: ['main .tipos'] },
      { rota: '/gerador', alvo: ['main .tipos .tipo:nth-last-child(-n + 2)'] },
      { rota: '/gerador', alvo: ['main .imprimir'] },
    ],
  },
  {
    id: 'administracao',
    icone: mdiCog,
    paradas: [
      { rota: '/usuarios', alvo: ['main a[href$="/usuarios/novo"]'] },
      { rota: '/usuarios', alvo: ['main a[href$="/usuarios/permissoes"]'] },
      { rota: '/usuarios', alvo: ['main cca-cabecalho-pagina .acoes button'] },
      { rota: '/configuracoes', alvo: ['main section.cartao:first-of-type'] },
      { rota: '/seguranca', alvo: ['main section.cartao:first-of-type'] },
      { rota: '/falhas', alvo: ['main section.cartao:first-of-type'] },
    ],
  },
  {
    id: 'conta',
    icone: mdiAccountCircle,
    paradas: [
      { rota: '/conta', alvo: ['main cca-foto-perfil'] },
      { rota: '/conta', alvo: ['main cca-seguranca-conta section:first-of-type'] },
      { rota: '/conta', alvo: ['main cca-seguranca-conta section:last-of-type'] },
    ],
  },
  {
    id: 'fim',
    icone: mdiFlagCheckered,
    paradas: [{ alvo: ['aside .ajuda', 'header .usuario'] }],
  },
];

/** `/champions/lancar` também é do módulo `champions`. */
const moduloDe = (rota: string) => {
  const [, inicio] = rota.split('/');
  return MENU.flatMap((g) => g.itens).find((i) => i.rota === `/${inicio}`)?.id ?? inicio;
};

/** Cada pessoa vê só o que o cargo dela usa, e só telas que ela pode abrir. */
export function assuntosPara(permissoes: Record<string, Escopo>, cargo: Cargo): Assunto[] {
  const abre = (rota?: string) =>
    !rota || rota === '/conta' || rota === '/notificacoes' || `${moduloDe(rota)}:ver` in permissoes;
  return ASSUNTOS.filter((a) => !a.alcance || permissoes[a.alcance[0]] === a.alcance[1])
    .map(({ id, icone, paradas }) => ({
      id,
      icone,
      paradas: paradas.flatMap(({ rota, alvo, permissao, atende }, i) =>
        abre(rota) &&
        (!permissao || permissao in permissoes) &&
        (atende === undefined || atende === !!setorDe(cargo))
          ? [{ assunto: id, texto: `tutorial.${id}_${i + 1}`, rota, alvo }]
          : [],
      ),
    }))
    .filter((a) => a.paradas.length);
}
