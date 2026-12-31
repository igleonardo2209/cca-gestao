package br.com.cca.gestao.alunos.aplicacao;

import java.math.BigDecimal;
import java.util.List;

/** O que a ficha do aluno mostra das notas. Implementada pelo módulo das avaliações. */
public interface NotasDosAlunos {
  /** Tarefas de casa conferidas. */
  record Tarefas(long feitas, long parte, long naoFeitas) {}

  /**
   * Um livro que o aluno fez em uma turma.
   *
   * @param media das provas completas
   * @param parcial ainda faltam provas ou notas
   * @param fechado a turma já passou deste livro, ou o curso terminou
   * @param resultado só depois da confirmação da direção
   * @param tarefas {@code null} sem nenhuma conferida
   */
  record NotasDoLivro(
      String chave,
      String turma,
      String livro,
      BigDecimal media,
      boolean parcial,
      String situacao,
      String resultado,
      boolean fechado,
      Tarefas tarefas) {}

  /** Só das turmas que quem consulta alcança. */
  List<NotasDoLivro> de(long alunoId);
}
