package br.com.cca.gestao.calendario.aplicacao;

import br.com.cca.gestao.anoletivo.aplicacao.AnosLetivos;
import br.com.cca.gestao.calendario.dominio.Evento;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import java.time.LocalDate;
import java.util.List;

/** Em que dias se espera aula, dentro do período pedido a {@link Agendas}. */
public final class Agenda {
  private final List<AnosLetivos.Visto> anos;
  private final List<Evento.Dados> semAula;

  Agenda(List<AnosLetivos.Visto> anos, List<Evento.Dados> semAula) {
    this.anos = anos;
    this.semAula = semAula;
  }

  public boolean letivo(LocalDate dia) {
    return anos.stream().anyMatch(a -> !dia.isBefore(a.inicio()) && !dia.isAfter(a.fim()));
  }

  /** Feriado ou recesso da escola toda ou desta turma. */
  public boolean semAula(long turmaId, LocalDate dia) {
    return semAula.stream()
        .anyMatch(e ->
            !e.inicio().isAfter(dia)
                && !e.fim().isBefore(dia)
                && (e.turmaIds().isEmpty() || e.turmaIds().contains(turmaId)));
  }

  /** Turma ativa, com alunos, em ano letivo cadastrado e fora de feriado e recesso. */
  public boolean temAula(TurmaEmAula t, LocalDate dia) {
    return t.ativa()
        && letivo(dia)
        && !semAula(t.id(), dia)
        && !t.aulasEm(dia).isEmpty()
        && !t.alunosEm(dia).isEmpty();
  }
}
