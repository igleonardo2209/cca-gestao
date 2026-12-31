export type Cargo =
  | 'DIRECAO'
  /** Quem cuida do sistema. Alcança tudo, como a direção. */
  | 'ADMINISTRADOR'
  | 'COORDENACAO'
  /** Coordena a escola toda e dá aula nas próprias turmas. */
  | 'COORDENACAO_PROFESSOR'
  | 'SECRETARIA'
  | 'PROFESSOR'
  | 'PAINEL';
export type Escopo = 'TODOS' | 'PROPRIAS_TURMAS';
export type Idioma = 'pt-BR' | 'en' | 'es';
export type Tema = 'claro' | 'escuro';

export const IDIOMAS: { codigo: Idioma; nome: string }[] = [
  { codigo: 'pt-BR', nome: 'Português' },
  { codigo: 'en', nome: 'English' },
  { codigo: 'es', nome: 'Español' },
];
export const TAMANHOS_TEXTO = [90, 100, 112, 125] as const;

export interface Preferencias {
  idioma: Idioma;
  tema: Tema;
  tamanhoTexto: number;
  menuRecolhido: boolean;
  tutorialVisto: boolean;
  /** Som quando chega uma solicitação. Quem nunca escolheu fica com ele ligado. */
  somSolicitacoes?: boolean;
}
export const PREFERENCIAS_PADRAO: Preferencias = {
  idioma: 'pt-BR',
  tema: 'claro',
  tamanhoTexto: 100,
  menuRecolhido: false,
  tutorialVisto: false,
};

export interface Sessao {
  /** Cadastro da pessoa na equipe. */
  colaboradorId: number;
  foto: number;
  nome: string;
  email: string;
  usuario: string;
  cargo: Cargo;
  permissoes: Record<string, Escopo>;
  preferencias: Preferencias;
  /** Até trocar a senha, nada além da troca é permitido. */
  trocarSenha: 'PROVISORIA' | 'VENCIDA' | null;
  /** Valores da escola que os formulários usam. */
  parametros: { mediaPadrao: number; vagasPadrao: number; senhaMinimo: number };
}

/** Corpo de erro da API (Problem Details, RFC 9457). `codigo` tem tradução em `erros.<codigo>`. */
export interface Problema {
  status: number;
  codigo: string;
  dados?: Record<string, unknown>;
  correlacao?: string;
}

/** Um resultado da busca do topo. `rota` são as partes do endereço da tela. */
export interface Achado {
  texto: string;
  detalhe: string;
  rota: (string | number)[];
}
export interface GrupoAchado {
  id: 'alunos' | 'turmas' | 'comunicados';
  itens: Achado[];
}
