import { Endereco, ENDERECO_VAZIO } from '../../shared/modelos-pessoa';
import { IdiomaEnsino } from '../materiais/modelos';
import { ConfiguracaoContrato } from '../matriculas/modelos';
import { contratoInicial } from '../matriculas/texto-contrato';
import { RegistroMudanca } from '../usuarios/modelos';

/** Dados oficiais, usados em boletins, declarações e certificados. */
export interface Instituicao {
  nomeFantasia: string;
  razaoSocial: string;
  cnpj: string;
  telefone: string;
  email: string;
  responsavel: string;
  cargoResponsavel: string;
  informacoes: string;
  endereco: Endereco;
  /** Imagem em `data:`. Sem ela, vale a logo que vem com o sistema. */
  logo: string | null;
}

export const ITENS_PAPEL = [
  'razaoSocial',
  'cnpj',
  'endereco',
  'contato',
  'responsavel',
  'informacoes',
] as const;
export type ItemPapel = (typeof ITENS_PAPEL)[number];
export interface Documentos {
  cabecalho: string;
  rodape: string;
  boletins: ItemPapel[];
  certificados: ItemPapel[];
}

/** Números que a escola pode mudar sem mexer no código. */
export const LIMITES_REGRAS = {
  alertaFrequencia: [1, 100],
  alertaOcupacao: [1, 100],
  mediaPadrao: [1, 100],
  /** 0 = sem sugestão ao criar a turma. */
  vagasPadrao: [0, 100],
  diasPlanejamento: [1, 14],
  diasEventos: [1, 90],
} as const;
export type Regras = Record<keyof typeof LIMITES_REGRAS, number>;
export const REGRAS_PADRAO: Regras = {
  alertaFrequencia: 70,
  alertaOcupacao: 80,
  mediaPadrao: 60,
  vagasPadrao: 0,
  diasPlanejamento: 7,
  diasEventos: 30,
};

export const LIMITES_SEGURANCA = {
  senhaMinimo: [8, 64],
  /** 0 desliga a troca periódica. */
  senhaValidade: [0, 365],
  senhasLembradas: [0, 20],
  /** Sem uso por este tempo, a pessoa precisa entrar de novo. */
  sessaoMinutos: [10, 480],
  /** Depois disso, a ficha de quem saiu aparece para a direção decidir. */
  retencaoAnos: [1, 30],
} as const;
export type Seguranca = Record<keyof typeof LIMITES_SEGURANCA, number>;
export const SEGURANCA_PADRAO: Seguranca = {
  senhaMinimo: 12,
  senhaValidade: 90,
  senhasLembradas: 5,
  sessaoMinutos: 60,
  retencaoAnos: 5,
};

export interface Configuracao {
  instituicao: Instituicao;
  documentos: Documentos;
  regras: Regras;
  seguranca: Seguranca;
  idiomas: IdiomaEnsino[];
  contrato: ConfiguracaoContrato;
}
export type Secao = keyof Configuracao;
export const SECOES: Secao[] = [
  'instituicao',
  'documentos',
  'regras',
  'idiomas',
  'seguranca',
  'contrato',
];
export interface PaginaConfiguracao extends Configuracao {
  historico: Record<Secao, RegistroMudanca[]>;
}

/** Do contrato da escola. O que ela ainda não informou fica vazio; nada aqui é inventado. */
export const instituicaoInicial = (): Instituicao => ({
  nomeFantasia: 'CCA — English School',
  razaoSocial: 'CCA IDIOMAS EIRELI',
  cnpj: '27044500000181',
  telefone: '',
  email: '',
  responsavel: '',
  cargoResponsavel: '',
  informacoes: '',
  endereco: {
    ...ENDERECO_VAZIO,
    logradouro: 'QD 01 MR 06 LOTE 29',
    complemento: 'SOBRELOJA',
    bairro: 'SETOR LESTE',
    cidade: 'Planaltina',
    uf: 'GO',
  },
  logo: null,
});

export const configuracaoInicial = (): Omit<Configuracao, 'regras' | 'idiomas'> => ({
  instituicao: instituicaoInicial(),
  documentos: {
    cabecalho: '',
    rodape: '',
    boletins: ['contato'],
    certificados: ['razaoSocial', 'cnpj', 'endereco', 'contato', 'responsavel'],
  },
  seguranca: { ...SEGURANCA_PADRAO },
  contrato: contratoInicial(),
});

/** O que sai no papel, já filtrado pelo que a escola escolheu mostrar. */
export interface Papel {
  nome: string;
  logo: string | null;
  cabecalho: string;
  rodape: string;
  linhas: { item: ItemPapel; valor: string }[];
}
