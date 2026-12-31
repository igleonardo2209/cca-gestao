package br.com.cca.gestao.frequencia.aplicacao;

import java.time.LocalDate;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/** O que as aulas mostram do planejamento. Implementada pelo módulo do planejamento. */
public interface PlanosDeAula {
  record Planejado(String conteudo, String objetivos, String atividades, String material) {}

  Optional<Planejado> de(long turmaId, LocalDate dia);

  /** Dias já planejados, por turma. */
  Map<Long, Set<LocalDate>> entre(LocalDate de, LocalDate ate);
}
