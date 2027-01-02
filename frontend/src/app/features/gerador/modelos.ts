import type { Avaliacao, PdfDoLivro, Provas } from '../materiais/modelos';
import type { EventoFolha } from './folhas/base';

/** O que a tela já sabe de uma turma, para preencher as folhas sozinha. */
export interface TurmaDoGerador {
  id: number;
  nome: string;
  emoji: string;
  idioma: string;
  /** Nulo enquanto a turma está com o livro a definir. */
  livroId: number | null;
  /** A pontuação com que a turma começou o livro, a mesma do boletim (D123). */
  avaliacao: Avaliacao | null;
  professor: string;
  horarios: { dia: number; inicio: string; fim: string }[];
  alunos: string[];
}
export interface LivroDoGerador {
  id: number;
  nome: string;
  idioma: string;
  avaliacao: Avaliacao | null;
  pdf: PdfDoLivro | null;
  provas: Provas;
  gabaritos: Provas;
}
export interface DadosMaterial {
  nome: string;
  quantidade: string;
  /** Para quem entregar. */
  professor: string;
}
export interface DadosPedidoLivro {
  alunoId: number;
  livroId: number;
  chegada: string;
  entrega: string;
}
interface ComDono {
  id: number;
  por: string;
  em: string;
  /** Quem escreveu, ou quem alcança a escola inteira. */
  podeMudar: boolean;
}
export type Material = DadosMaterial & ComDono;
export type PedidoLivro = DadosPedidoLivro & ComDono & { aluno: string; livro: string };
export interface PainelGerador {
  turmas: TurmaDoGerador[];
  livros: LivroDoGerador[];
  professores: string[];
  /** Só eventos da escola inteira, sem os internos da equipe. */
  eventos: EventoFolha[];
  alunos: { id: number; nome: string; codigo: string }[];
  materiais: Material[];
  pedidos: PedidoLivro[];
}
export const MAX_MATERIAL = 60;
export const MAX_QUANTIDADE = 8;
