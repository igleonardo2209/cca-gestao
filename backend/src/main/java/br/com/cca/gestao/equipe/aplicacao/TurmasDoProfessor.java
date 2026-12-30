package br.com.cca.gestao.equipe.aplicacao;

import br.com.cca.gestao.compartilhado.valor.Horario;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;

/** As turmas na ficha do professor. Quem responde é o módulo das turmas. */
public interface TurmasDoProfessor {
  record Periodo(LocalDate inicio, LocalDate fim) {}

  /**
   * @param substituicao preenchido quando a turma é de outro professor
   */
  record Turma(long id, String nome, String emoji, List<Horario> horarios, Periodo substituicao) {}

  Map<Long, List<Turma>> de(Collection<Long> professores);
}
