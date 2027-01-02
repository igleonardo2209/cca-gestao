package br.com.cca.gestao.calendario.aplicacao;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

/** Dias marcados em outra tela que o calendário também mostra. Implementada pela Thematic Class. */
public interface DiasMarcados {
  record Marcado(
      String tipo, String titulo, LocalDate data, List<Long> turmaIds, String por, Instant em) {}

  /** Só das turmas pedidas, que são as que a pessoa pode ver. */
  List<Marcado> entre(LocalDate de, LocalDate ate, Collection<Long> turmas);
}
