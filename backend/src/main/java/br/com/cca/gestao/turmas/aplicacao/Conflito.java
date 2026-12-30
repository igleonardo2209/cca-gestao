package br.com.cca.gestao.turmas.aplicacao;

import java.util.Map;

/** Regra que só a direção pode dispensar. */
public record Conflito(Tipo tipo, Map<String, Object> dados) {
  public enum Tipo {
    PROFESSOR_OCUPADO,
    PROFESSOR_INDISPONIVEL,
    PROFESSOR_AUSENTE,
    ALUNO_OCUPADO,
    TURMA_LOTADA
  }
}
