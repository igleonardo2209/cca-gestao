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
}

export interface LivroCursado {
  idioma: string;
  livro: string;
  nivel: string | null;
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
  | ({ tipo: 'CONCLUSAO'; em: string } & LivroCursado)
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
