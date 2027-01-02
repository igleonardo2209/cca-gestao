import { Resultado } from '../ano-letivo/modelos';
import { Boletim } from '../avaliacoes/modelos';
import { Papel } from '../configuracoes/modelos';

export const TIPOS_DOCUMENTO = ['MATRICULA', 'FREQUENCIA', 'CONCLUSAO', 'HISTORICO'] as const;
export type TipoDocumento = (typeof TIPOS_DOCUMENTO)[number];

/** O que a pessoa pede para emitir. */
export interface PedidoDocumento {
  alunoId: number;
  tipo: TipoDocumento;
  /** Só na declaração de frequência. */
  de?: string;
  ate?: string;
  /** Só no certificado: o livro concluído. */
  livro?: string;
  /** Só no certificado, quando a direção corrige o que veio preenchido. */
  certificado?: Correcao;
}

/** Tudo o que se pode corrigir no certificado. Nível vazio sai sem nível. */
export interface Correcao {
  aluno: string;
  livro: string;
  nivel: string;
  nivelNome: string;
  horas: number;
  em: string;
}
/** Pelo CEFR. O que vem depois do ponto, como em B2.1, é divisão do curso. */
const NIVEIS: Record<string, { en: string; es: string }> = {
  'PRE-A1': { en: 'Starter', es: 'Inicial' },
  A1: { en: 'Beginner', es: 'Principiante' },
  A2: { en: 'Elementary', es: 'Elemental' },
  B1: { en: 'Intermediate', es: 'Intermedio' },
  B2: { en: 'Upper Intermediate', es: 'Intermedio Alto' },
  C1: { en: 'Advanced', es: 'Avanzado' },
  C2: { en: 'Proficiency', es: 'Maestría' },
};
/** O certificado de espanhol sai em espanhol; os outros, em inglês. */
export const linguaDoCertificado = (idioma: string) => (idioma === 'Espanhol' ? 'es' : 'en');
export const nomeDoNivel = (nivel: string | null, idioma: string): string | null =>
  NIVEIS[nivel?.split('.')[0].trim().toUpperCase() ?? '']?.[linguaDoCertificado(idioma)] ?? null;

export interface LivroCursado {
  idioma: string;
  livro: string;
  nivel: string | null;
}
export interface Certificado extends LivroCursado {
  tipo: 'CONCLUSAO';
  /** O nome como sai no certificado. */
  aluno: string;
  nivelNome: string | null;
  /** Do contrato. `null` enquanto ninguém informar. */
  horas: number | null;
  em: string;
}
export type Conteudo =
  | {
      tipo: 'MATRICULA';
      turmas: (LivroCursado & { turma: string; horarios: string; desde: string })[];
    }
  | {
      tipo: 'FREQUENCIA';
      de: string;
      ate: string;
      idiomas: {
        idioma: string;
        presencas: number;
        faltas: number;
        justificadas: number;
        percentual: number | null;
      }[];
    }
  | Certificado
  | {
      tipo: 'HISTORICO';
      livros: (LivroCursado & {
        ano: number;
        media: number;
        percentual: number | null;
        resultado: Resultado;
        /** Livro feito antes do sistema: as notas de cada prova não estão aqui. */
        semBoletim: boolean;
      })[];
      emCurso: LivroCursado[];
      /** Um por livro, do primeiro ao atual. */
      boletins: Boletim[];
    };

/** O documento como sai no papel. Depois de emitido, não muda mais. */
export interface Documento {
  /** Vazio na prévia. */
  id: number | null;
  numero: string | null;
  data: string;
  cidade: string;
  escola: Papel;
  assinatura: { nome: string; cargo: string };
  aluno: { id: number; codigo: string; nome: string; nascimento: string; cpf: string };
  conteudo: Conteudo;
  por: string;
  /** Falso quando o resultado que o certificado atesta foi reaberto ou mudou. */
  valido: boolean;
}

export interface DocumentoResumo {
  id: number;
  numero: string;
  tipo: TipoDocumento;
  aluno: string;
  codigo: string;
  livro: string | null;
  data: string;
  por: string;
  valido: boolean;
}

export interface AlunoParaDocumento {
  id: number;
  codigo: string;
  nome: string;
  ativo: boolean;
}
export interface OpcoesDocumento {
  aluno: AlunoParaDocumento;
  matricula: boolean;
  historico: boolean;
  concluidos: (LivroCursado & { chave: string; em: string })[];
}
