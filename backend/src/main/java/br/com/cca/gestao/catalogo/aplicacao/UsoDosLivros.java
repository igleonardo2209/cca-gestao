package br.com.cca.gestao.catalogo.aplicacao;

/** Quem usa os livros responde por aqui: o catálogo não conhece alunos nem turmas. */
public interface UsoDosLivros {
  /** Já foi de algum aluno ou turma, mesmo que não seja mais. */
  boolean emUso(long livroId);

  /** O livro passou a ter avaliação em uso. */
  default void avaliacaoAtivada(long livroId, long esquemaId) {}
}
