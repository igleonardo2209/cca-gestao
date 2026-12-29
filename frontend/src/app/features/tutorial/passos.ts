import {
  mdiAccountCircle,
  mdiAccountGroup,
  mdiCalendarMonth,
  mdiCertificate,
  mdiCheckboxMarkedCirclePlusOutline,
  mdiClipboardTextClock,
  mdiCog,
  mdiFileSign,
  mdiFlagCheckered,
  mdiGoogleClassroom,
  mdiHandWave,
  mdiHumanMaleBoard,
  mdiMenu,
  mdiPencilRuler,
  mdiViewDashboard,
} from '@mdi/js';
import { Escopo } from '../../core/modelos';

interface Regra {
  id: string;
  icone: string;
  /** Tela que o passo explica. */
  rota?: string;
  /** Só para quem alcança isto. */
  alcance?: [permissao: string, escopo: Escopo];
  /** Permissão exigida por cada frase; vazio vale para todos. Textos em `tutorial.<id>_<n>`. */
  frases: string[];
}
export interface Passo {
  id: string;
  icone: string;
  rota?: string;
  /** Chaves de tradução. */
  frases: string[];
}

const PASSOS: Regra[] = [
  { id: 'bemvindo', icone: mdiHandWave, frases: ['', ''] },
  { id: 'menu', icone: mdiMenu, frases: ['', '', ''] },
  {
    id: 'aula',
    icone: mdiHumanMaleBoard,
    rota: '/dashboard',
    alcance: ['chamada:registrar', 'PROPRIAS_TURMAS'],
    frases: ['', '', ''],
  },
  {
    id: 'dashboard',
    icone: mdiViewDashboard,
    rota: '/dashboard',
    alcance: ['alunos:ver', 'TODOS'],
    frases: ['', ''],
  },
  {
    id: 'pessoas',
    icone: mdiAccountGroup,
    rota: '/alunos',
    frases: ['alunos:editar', 'alunos:editar', 'professores:ver'],
  },
  {
    id: 'matriculas',
    icone: mdiFileSign,
    rota: '/matriculas',
    frases: ['matriculas:editar', 'matriculas:ver', 'matriculas:editar'],
  },
  {
    id: 'turmas',
    icone: mdiGoogleClassroom,
    rota: '/turmas',
    frases: ['turmas:editar', 'turmas:editar', 'turmas:editar'],
  },
  {
    id: 'frequencia',
    icone: mdiCheckboxMarkedCirclePlusOutline,
    rota: '/frequencia',
    frases: ['frequencia:ver', 'frequencia:ver', 'chamada:aprovar'],
  },
  {
    id: 'notas',
    icone: mdiPencilRuler,
    rota: '/avaliacoes',
    frases: ['notas:lancar', 'avaliacoes:ver', 'avaliacoes:ver'],
  },
  {
    id: 'planejamento',
    icone: mdiClipboardTextClock,
    rota: '/planejamento',
    frases: ['planejamento:editar', 'planejamento:editar', 'planejamento:comentar'],
  },
  {
    id: 'escola',
    icone: mdiCalendarMonth,
    rota: '/calendario',
    frases: ['calendario:ver', 'comunicados:ver', 'mural:ver'],
  },
  {
    id: 'documentos',
    icone: mdiCertificate,
    rota: '/documentos',
    frases: ['documentos:ver', 'relatorios:ver'],
  },
  {
    id: 'administracao',
    icone: mdiCog,
    rota: '/usuarios',
    frases: ['usuarios:ver', 'configuracoes:ver', 'seguranca:ver'],
  },
  { id: 'conta', icone: mdiAccountCircle, rota: '/conta', frases: ['', '', ''] },
  { id: 'fim', icone: mdiFlagCheckered, frases: ['', ''] },
];

/** Cada pessoa vê só o que o cargo dela usa. */
export function passosPara(permissoes: Record<string, Escopo>): Passo[] {
  return PASSOS.filter((p) => !p.alcance || permissoes[p.alcance[0]] === p.alcance[1])
    .map(({ id, icone, rota, frases }) => ({
      id,
      icone,
      // Sem acesso à tela, o passo explica mas não oferece abrir.
      rota: rota === '/conta' || `${rota?.slice(1)}:ver` in permissoes ? rota : undefined,
      frases: frases.flatMap((permissao, i) =>
        !permissao || permissao in permissoes ? [`tutorial.${id}_${i + 1}`] : [],
      ),
    }))
    .filter((p) => p.frases.length);
}
