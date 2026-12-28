import { mascarar } from '../../shared/formatos';
import { Endereco, Movimento } from '../../shared/modelos-pessoa';
import { NotasDoAluno } from '../avaliacoes/modelos';
import { FrequenciaIdioma } from '../frequencia/modelos';
import { AutorizacaoImagem } from '../seguranca/privacidade';
import { TurmaDoAluno } from '../turmas/modelos';

export type SituacaoAluno = 'ATIVO' | 'INATIVO' | 'DESISTENTE';
export const PARENTESCOS = [
  'MAE',
  'PAI',
  'AVO',
  'TIO',
  'IRMAO',
  'CONJUGE',
  'TUTOR',
  'OUTRO',
] as const;
export type Parentesco = (typeof PARENTESCOS)[number];

export const TOM_SITUACAO = {
  ATIVO: 'sucesso',
  INATIVO: 'neutro',
  DESISTENTE: 'aviso',
} as const;

export interface Responsavel {
  id: number;
  nome: string;
  telefone: string;
  email: string;
  endereco: Endereco;
  anonimizado?: boolean;
}
export interface ResponsavelComAlunos extends Responsavel {
  alunos: { id: number; codigo: string; nome: string; parentesco: Parentesco }[];
}
/** Com `responsavelId` usa um cadastro existente; sem ele, cria um novo. */
export interface VinculoResponsavel {
  responsavelId: number | null;
  nome: string;
  telefone: string;
  email: string;
  parentesco: Parentesco;
  principal: boolean;
  recebeComunicados: boolean;
}
export interface Nivelamento {
  idioma: string;
  data: string;
  nivel: string;
  resultado: string;
  aplicadoPor: string;
  observacao: string;
}
/** O aluno em um idioma. Cada idioma anda por conta própria. */
export interface Percurso {
  idioma: string;
  livroId: number;
  /** Concluído: aprovado no último livro da sequência. */
  situacao: 'EM_CURSO' | 'INTERROMPIDO' | 'CONCLUIDO';
}
export interface DadosAluno {
  nome: string;
  nascimento: string;
  cpf: string;
  genero: string;
  telefone: string;
  email: string;
  endereco: Endereco;
  entrada: string;
  observacao: string;
  responsaveis: VinculoResponsavel[];
}
export interface Aluno extends DadosAluno {
  id: number;
  /** Versão da foto de perfil; 0 quando não há. */
  foto: number;
  /** Última autorização de uso de imagem, valendo ou retirada. */
  imagem: AutorizacaoImagem | null;
  /** Dados pessoais apagados a pedido, pela LGPD. Não tem volta. */
  anonimizado?: boolean;
  codigo: string;
  situacao: SituacaoAluno;
  /** Voltou depois de parar: precisa de teste antes de seguir em qualquer idioma. */
  exigeNivelamento: boolean;
  percursos: Percurso[];
  nivelamentos: Nivelamento[];
  /** Atuais primeiro, depois as anteriores. */
  turmas: TurmaDoAluno[];
  /** Totais do ano, por idioma. */
  frequencia: FrequenciaIdioma[];
  /** Andamento do livro em cada turma. */
  notas: NotasDoAluno[];
  /** Professor recebe só o necessário: sem CPF, endereço nem observação administrativa. */
  restrito: boolean;
  movimentos: Movimento[];
}
export interface IdiomaEnviado {
  idioma: string;
  livroId: number;
  teste: Omit<Nivelamento, 'idioma'> | null;
}

export interface LinhaImportacao {
  /** Número da linha na planilha, para a pessoa achar e corrigir. */
  numero: number;
  dados: DadosAluno;
  /** Chaves em `importacao.*`. */
  erros: string[];
  duplicado: string | null;
}
export interface ResultadoImportacao {
  importados: { codigo: string; nome: string }[];
  ignorados: number;
}

/** O do aluno ou, sem ele, o do responsável principal. */
export const telefoneDeContato = (a: Aluno): string =>
  mascarar('telefone', a.telefone || a.responsaveis.find((r) => r.principal)?.telefone);
