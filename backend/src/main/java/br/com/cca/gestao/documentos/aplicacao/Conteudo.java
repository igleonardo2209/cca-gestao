package br.com.cca.gestao.documentos.aplicacao;

import br.com.cca.gestao.avaliacoes.aplicacao.Boletins.Boletim;
import br.com.cca.gestao.documentos.aplicacao.Pedido.Tipo;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** O texto do documento, que muda conforme o tipo. */
sealed interface Conteudo {
  Tipo tipo();

  record NaTurma(
      String idioma, String livro, String nivel, String turma, String horarios, LocalDate desde) {}

  record Matricula(Tipo tipo, List<NaTurma> turmas) implements Conteudo {}

  record NoIdioma(
      String idioma, long presencas, long faltas, long justificadas, Double percentual) {}

  record Frequencia(Tipo tipo, LocalDate de, LocalDate ate, List<NoIdioma> idiomas)
      implements Conteudo {}

  /**
   * @param aluno o nome como sai no certificado
   * @param nivel do CEFR, como {@code nivelNome}; {@code null} nos livros infantis
   * @param horas {@code null} enquanto ninguém informar
   */
  record Conclusao(
      Tipo tipo,
      String aluno,
      String idioma,
      String livro,
      String nivel,
      String nivelNome,
      Integer horas,
      LocalDate em)
      implements Conteudo {}

  /**
   * @param semBoletim as notas de cada prova não estão no sistema
   */
  record Cursado(
      int ano,
      String idioma,
      String livro,
      String nivel,
      BigDecimal media,
      Double percentual,
      String resultado,
      boolean semBoletim) {}

  record EmCurso(String idioma, String livro, String nivel) {}

  record Historico(Tipo tipo, List<Cursado> livros, List<EmCurso> emCurso, List<Boletim> boletins)
      implements Conteudo {}
}
