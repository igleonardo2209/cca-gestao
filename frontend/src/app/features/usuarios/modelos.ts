import { Cargo, Escopo } from '../../core/modelos';
import { Movimento } from '../../shared/modelos-pessoa';
import { TipoEquipe } from '../equipe/modelos';

/** Cargos das pessoas. `PAINEL` é a conta da TV da recepção, que não é de ninguém. */
export const CARGOS_DE_ACESSO: Cargo[] = [
  'DIRECAO',
  'ADMINISTRADOR',
  'COORDENACAO',
  'COORDENACAO_PROFESSOR',
  'SECRETARIA',
  'PROFESSOR',
];
/** Têm tudo e não se editam: ninguém consegue trancar a escola do lado de fora. */
const COM_ACESSO_TOTAL = ['DIRECAO', 'ADMINISTRADOR'] as const;
type ComAcessoTotal = (typeof COM_ACESSO_TOTAL)[number];
export const acessoTotal = (cargo: Cargo): cargo is ComAcessoTotal =>
  (COM_ACESSO_TOTAL as readonly Cargo[]).includes(cargo);
export type CargoEditavel = Exclude<Cargo, ComAcessoTotal | 'PAINEL'>;
export const CARGOS_EDITAVEIS: CargoEditavel[] = [
  'COORDENACAO',
  'COORDENACAO_PROFESSOR',
  'SECRETARIA',
  'PROFESSOR',
];
/** Quem dá aula precisa da ficha em Professores: é ela que liga a pessoa às turmas. */
export const daAula = (cargo: Cargo): boolean =>
  cargo === 'PROFESSOR' || cargo === 'COORDENACAO_PROFESSOR';
/** O que é de quem dá a aula: a coordenação que dá aula só faz nas próprias turmas. */
export const DE_QUEM_DA_AULA = ['chamada:registrar', 'faltas:justificar', 'planejamento:editar'];
export const soNasProprias = (codigo: string, cargo: Cargo): boolean =>
  cargo === 'COORDENACAO_PROFESSOR' && DE_QUEM_DA_AULA.includes(codigo);
const COORDENACOES: CargoEditavel[] = ['COORDENACAO', 'COORDENACAO_PROFESSOR'];

export type SituacaoAcesso = 'ATIVO' | 'BLOQUEADO' | 'DESATIVADO';
export const TOM_ACESSO = { ATIVO: 'sucesso', BLOQUEADO: 'erro', DESATIVADO: 'neutro' } as const;

export interface UsuarioResumo {
  /** O mesmo do cadastro da pessoa na equipe. A conta da TV tem número próprio. */
  id: number;
  nome: string;
  foto: number;
  /** Vazio quando a pessoa entra só com o nome de usuário, como a TV. */
  email: string;
  /** Vazio quando a pessoa entra só com o e-mail. */
  usuario: string;
  cargo: Cargo;
  situacao: SituacaoAcesso;
  /** Ainda não trocou a senha provisória. */
  provisoria: boolean;
  ultimoAcesso: string | null;
}
export interface Usuario extends UsuarioResumo {
  /** Nulo na conta da TV, que não tem cadastro na equipe. */
  tipo: TipoEquipe | null;
  /** A própria pessoa não muda o cargo nem desativa o acesso dela. */
  proprio: boolean;
  doisFatores: boolean;
  movimentos: Movimento[];
}
/** O que identifica a conta: o e-mail ou, sem ele, o nome de usuário. */
export const identificacao = (u: Pick<UsuarioResumo, 'email' | 'usuario'>): string =>
  u.email || u.usuario;

export interface PessoaSemAcesso {
  id: number;
  nome: string;
  codigo: string;
  email: string;
  cargo: Cargo | null;
}
export interface DadosAcesso {
  email: string;
  usuario: string;
  cargo: Cargo;
}
/** A senha provisória aparece uma única vez, para ser entregue à pessoa. */
export interface ComSenha {
  usuario: Usuario;
  senha: string;
}

export interface Permissao {
  codigo: string;
  /** Vale para as turmas que o cargo alcança: todas ou só as próprias. */
  porTurma?: true;
  /** Só faz sentido para quem alcança todas as turmas. */
  todasTurmas?: true;
  /** Não pode ser dada a outros cargos (D06). A direção sempre pode. */
  somente?: CargoEditavel[];
  /** Sem esta, a permissão não tem efeito. */
  requer?: string;
}
const ver = (modulo: string, resto: Partial<Permissao> = {}): Permissao => ({
  codigo: `${modulo}:ver`,
  ...resto,
});
const T = { porTurma: true } as const;
const TODAS = { todasTurmas: true } as const;
const grupo = (modulo: string, consulta: Permissao, ...acoes: Permissao[]) => ({
  modulo,
  permissoes: [consulta, ...acoes.map((a) => ({ requer: consulta.codigo, ...a }))],
});

/** Tudo o que se pode permitir. O texto vem de `permissoes.<código>`. */
export const CATALOGO: { modulo: string; permissoes: Permissao[] }[] = [
  grupo('solicitacoes', ver('solicitacoes')),
  grupo(
    'alunos',
    ver('alunos', T),
    { codigo: 'alunos:editar', ...TODAS },
    { codigo: 'anotacoes:ver', ...T },
    { codigo: 'anotacoes:escrever', ...T, requer: 'anotacoes:ver' },
  ),
  grupo(
    'matriculas',
    ver('matriculas', { ...TODAS, somente: [...COORDENACOES, 'SECRETARIA'] }),
    { codigo: 'matriculas:editar', ...TODAS, somente: ['SECRETARIA'] },
    { codigo: 'matriculas:periodo', ...TODAS, somente: [] },
  ),
  grupo(
    'professores',
    ver('professores'),
    { codigo: 'professores:editar' },
    { codigo: 'ausencias:registrar' },
  ),
  grupo('funcionarios', ver('funcionarios'), { codigo: 'funcionarios:editar' }),
  grupo(
    'turmas',
    ver('turmas', T),
    { codigo: 'turmas:editar', ...TODAS },
    { codigo: 'meta:editar', ...T },
    { codigo: 'excecoes:autorizar', ...TODAS, somente: [] },
  ),
  grupo('horarios', ver('horarios', T)),
  grupo(
    'frequencia',
    ver('frequencia', T),
    { codigo: 'chamada:registrar', ...T },
    { codigo: 'faltas:justificar', ...T },
    { codigo: 'reposicoes:marcar', ...T },
    { codigo: 'chamada:aprovar', ...TODAS, somente: COORDENACOES },
  ),
  grupo(
    'avaliacoes',
    ver('avaliacoes', T),
    { codigo: 'notas:lancar', ...T },
    { codigo: 'boletim:observar', ...T },
    { codigo: 'notas:reabrir', ...TODAS, somente: COORDENACOES },
    { codigo: 'ano:editar', ...TODAS },
    { codigo: 'fechamento:revisar', ...TODAS, somente: COORDENACOES },
    { codigo: 'fechamento:confirmar', ...TODAS, somente: [] },
  ),
  grupo(
    'planejamento',
    ver('planejamento', T),
    { codigo: 'planejamento:editar', ...T },
    { codigo: 'planejamento:comentar', ...TODAS },
  ),
  grupo(
    'materiais',
    ver('materiais'),
    { codigo: 'materiais:editar' },
    { codigo: 'materiais:pdf', somente: ['SECRETARIA'] },
  ),
  grupo('calendario', ver('calendario'), { codigo: 'calendario:editar' }),
  grupo(
    'comunicados',
    ver('comunicados'),
    { codigo: 'comunicados:editar' },
    { codigo: 'comunicados:leituras' },
  ),
  grupo(
    'champions',
    ver('champions'),
    { codigo: 'champions:lancar', ...T },
    { codigo: 'champions:editar' },
  ),
  grupo('thematic', ver('thematic', T), { codigo: 'thematic:marcar', ...T }),
  grupo('clube', ver('clube', T), { codigo: 'clube:marcar', ...T }),
  grupo('tv', ver('tv'), { codigo: 'tv:editar' }),
  grupo('mural', ver('mural')),
  grupo('documentos', ver('documentos', TODAS), {
    codigo: 'documentos:corrigir',
    ...TODAS,
    somente: ['SECRETARIA'],
  }),
  grupo('gerador', ver('gerador'), { codigo: 'gerador:editar' }),
  grupo('relatorios', ver('relatorios', TODAS)),
  grupo('usuarios', ver('usuarios', { somente: [] })),
  grupo('configuracoes', ver('configuracoes', { somente: [] })),
  grupo('seguranca', ver('seguranca', { somente: [] })),
];
export const PERMISSOES = CATALOGO.flatMap((g) => g.permissoes);

export interface RegraCargo {
  alcance: Escopo;
  permissoes: string[];
}
/** Pode ser dada a este cargo, com este alcance e o que já foi marcado? */
export const cabe = (p: Permissao, cargo: CargoEditavel, r: RegraCargo): boolean =>
  (!p.somente || p.somente.includes(cargo)) &&
  !(p.todasTurmas && r.alcance !== 'TODOS') &&
  (!p.requer || r.permissoes.includes(p.requer));

/** Só do administrador: nem a direção a recebe, e por isso não está no catálogo. */
export const VER_FALHAS = 'falhas:ver';

/** Do cadastro do cargo para o que a sessão usa: permissão → alcance. */
export function expandir(cargo: Cargo, regra?: RegraCargo): Record<string, Escopo> {
  // A TV fica ligada na recepção, sem ninguém por perto: só mostra a tela dela.
  if (cargo === 'PAINEL') return { 'tv:exibir': 'TODOS' };
  const dadas = acessoTotal(cargo) ? PERMISSOES.map((p) => p.codigo) : regra!.permissoes;
  const alcance = acessoTotal(cargo) ? 'TODOS' : regra!.alcance;
  return Object.fromEntries([
    // O dashboard é a página inicial: todo mundo tem.
    ['dashboard:ver', 'TODOS'],
    ...PERMISSOES.filter((p) => dadas.includes(p.codigo)).map((p) => [
      p.codigo,
      soNasProprias(p.codigo, cargo) ? 'PROPRIAS_TURMAS' : p.porTurma ? alcance : 'TODOS',
    ]),
    ...(cargo === 'ADMINISTRADOR' ? [[VER_FALHAS, 'TODOS']] : []),
  ]);
}

/** Uma mudança registrada. `campo` é chave de tradução. */
export interface Mudanca {
  campo: string;
  /** Parte do campo: outra chave de tradução, ou um nome já escrito pela escola. */
  item?: string;
  nome?: string;
  /** Só diz que mudou: o conteúdo não cabe no histórico. */
  trocado?: true;
  de: string | number | boolean | null;
  para: string | number | boolean | null;
}
export interface RegistroMudanca {
  em: string;
  por: string;
  mudancas: Mudanca[];
}
export interface PermissoesCargo extends RegraCargo {
  cargo: CargoEditavel;
  padrao: RegraCargo;
  /** Quantas pessoas ativas têm este cargo. */
  pessoas: number;
  historico: RegistroMudanca[];
}
