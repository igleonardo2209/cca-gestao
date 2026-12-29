export type TipoContrato = 'MATRICULA' | 'REMATRICULA';
export type SituacaoContrato = 'EMITIDO' | 'ASSINADO' | 'CANCELADO';
export const TOM_CONTRATO = { EMITIDO: 'aviso', ASSINADO: 'sucesso', CANCELADO: 'neutro' } as const;

export const ESTADOS_CIVIS = ['SOLTEIRO', 'CASADO', 'DIVORCIADO', 'VIUVO', 'OUTRO'] as const;
export type EstadoCivil = (typeof ESTADOS_CIVIS)[number];
/** Fotos ou PDF do contrato assinado. */
export const EXTENSOES_CONTRATO = ['pdf', 'jpg', 'jpeg', 'png'];
export const MAX_MOTIVO = 500;

/** O que a secretaria completa sobre o aluno. Nome e nascimento vêm do cadastro. */
export interface PessoaDigitada {
  cpf: string;
  rg: string;
  orgao: string;
  estadoCivil: EstadoCivil;
  profissao: string;
  endereco: string;
  bairro: string;
  cep: string;
  cidade: string;
  residencial: string;
  celular: string;
  referencia1: string;
  referencia2: string;
  responsavelId: number | null;
  responsavelCpf: string;
  responsavelRg: string;
}
export interface PessoaContrato extends PessoaDigitada {
  codigo: string;
  nome: string;
  genero: string;
  nascimento: string;
  responsavel: string;
}
/** Preços em centavos. */
export interface Condicoes {
  cargaHoraria: number;
  meses: number;
  horasSemana: number;
  materialIncluso: boolean;
  parcelas: number;
  parcela: number;
  desconto: number;
  primeiroDia: number;
  dia: number;
  material: number;
}
export const LIMITES_CONDICOES = {
  cargaHoraria: [1, 2000],
  meses: [1, 60],
  horasSemana: [1, 40],
  parcelas: [1, 60],
  primeiroDia: [1, 31],
  dia: [1, 31],
} as const;

export interface PedidoContrato {
  alunoId: number;
  idioma: string;
  tipo: TipoContrato;
  ano: number;
  campanha: string;
  pessoa: PessoaDigitada;
  condicoes: Condicoes;
}
export interface Empresa {
  nome: string;
  razaoSocial: string;
  cnpj: string;
  endereco: string;
  bairro: string;
  cidade: string;
}
/** O documento como saiu. A segunda via mostra isto, e não o cadastro de hoje. */
export interface Contrato {
  /** `null` na prévia. */
  id: number | null;
  numero: string | null;
  alunoId: number;
  tipo: TipoContrato;
  ano: number;
  idioma: string;
  livro: string;
  campanha: string;
  data: string;
  empresa: Empresa;
  pessoa: PessoaContrato;
  condicoes: Condicoes;
  /** Textos com os campos já preenchidos. */
  quadro: string;
  texto: string;
  situacao: SituacaoContrato;
  assinadoEm: string | null;
  motivo: string;
  por: string;
}
export interface ContratoAberto extends Contrato {
  /** O logo atual da escola. Não fica guardado em cada contrato porque é grande. */
  logo: string | null;
  anexos: { id: number; nome: string; tamanho: number }[];
}
export interface ContratoResumo {
  id: number;
  numero: string;
  alunoId: number;
  aluno: string;
  codigo: string;
  tipo: TipoContrato;
  ano: number;
  idioma: string;
  livro: string;
  data: string;
  situacao: SituacaoContrato;
  assinadoEm: string | null;
  comCopia: boolean;
}

export interface PeriodoRematricula {
  ano: number;
  inicio: string;
  fim: string;
}
export interface AlunoRenovacao {
  alunoId: number;
  aluno: string;
  codigo: string;
  foto: number;
  idioma: string;
  livro: string;
  turma: string;
  /** O contrato do ano novo, se já saiu. */
  contratoId: number | null;
  situacao: 'FALTA' | 'EMITIDO' | 'ASSINADO';
}
export interface PainelMatriculas {
  contratos: ContratoResumo[];
  periodo: (PeriodoRematricula & { aberto: boolean; alunos: AlunoRenovacao[] }) | null;
}

export interface AlunoParaContrato {
  id: number;
  codigo: string;
  nome: string;
  idiomas: string;
}
export interface OpcoesContrato {
  aluno: {
    id: number;
    codigo: string;
    nome: string;
    nascimento: string;
    genero: string;
    menor: boolean;
  };
  responsaveis: { id: number; nome: string; telefone: string }[];
  cursos: { idioma: string; livro: string; condicoes: Condicoes }[];
  /** Já preenchido com o cadastro e com o último contrato. */
  pessoa: PessoaDigitada;
  /** Tem contrato de outro ano: o mais provável é rematrícula. */
  renovacao: boolean;
  anos: number[];
  /** Ano com rematrícula aberta hoje. */
  aberta: number | null;
}
export interface Assinatura {
  data: string;
  anexoIds: number[];
}

/** Configurações > Contrato. */
export interface ConfiguracaoContrato {
  /** Como a empresa aparece no topo do contrato. */
  empresa: string;
  quadro: string;
  texto: string;
  padrao: Condicoes;
}

export const total = (c: Condicoes): number => c.parcelas * c.parcela;
export const comDesconto = (c: Condicoes): number => c.parcela - c.desconto;
export const cursoDe = (idioma: string): string => `CURSO DE ${idioma}`.toUpperCase();
