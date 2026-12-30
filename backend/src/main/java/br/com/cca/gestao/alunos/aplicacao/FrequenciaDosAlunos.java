package br.com.cca.gestao.alunos.aplicacao;

import java.util.Collection;
import java.util.List;
import java.util.Map;

/** O que a ficha do aluno mostra da frequência. Implementada pelo módulo da frequência. */
public interface FrequenciaDosAlunos {
  /**
   * @param percentual presenças entre presenças e faltas, de 0 a 100; {@code null} sem aulas. Falta
   *     justificada fica fora
   */
  record FrequenciaIdioma(
      String idioma,
      long presencas,
      long faltas,
      long justificadas,
      Double percentual,
      boolean alerta) {}

  /** No ano corrente, só dos idiomas em que quem consulta alcança uma turma do aluno. */
  Map<Long, List<FrequenciaIdioma>> de(Collection<Long> alunos);
}
