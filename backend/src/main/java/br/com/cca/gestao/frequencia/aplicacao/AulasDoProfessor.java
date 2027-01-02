package br.com.cca.gestao.frequencia.aplicacao;

import br.com.cca.gestao.calendario.aplicacao.Agenda;
import br.com.cca.gestao.calendario.aplicacao.Agendas;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Horario;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** A próxima aula do professor e as que ficaram sem chamada. */
@Service
@Transactional(readOnly = true)
public class AulasDoProfessor {
  private static final int DIAS_SEM_REGISTRO = 7;
  private static final int DIAS_A_FRENTE = 14;

  /**
   * @param agora a aula está acontecendo
   * @param substituindo a turma é de outro professor
   */
  public record Prevista(
      long turmaId,
      String turma,
      String livro,
      LocalDate data,
      String inicio,
      String fim,
      int alunos,
      boolean planejada,
      boolean substituindo,
      boolean agora) {}

  public record Minhas(
      Prevista proxima,
      List<Prevista> semRegistro,
      List<Reposicoes.Vista> reposicoes,
      List<? extends EncontrosDoProfessor.DoDia> clube) {}

  private record Periodo(
      Agenda agenda, Map<Long, Set<LocalDate>> dadas, Map<Long, Set<LocalDate>> planejadas) {}

  private final TurmasEmAula turmas;
  private final LeituraDeAulas aulas;
  private final Reposicoes reposicoes;
  private final Agendas agendas;
  private final PlanosDeAula planos;
  private final EncontrosDoProfessor clube;

  AulasDoProfessor(
      TurmasEmAula turmas,
      LeituraDeAulas aulas,
      Reposicoes reposicoes,
      Agendas agendas,
      PlanosDeAula planos,
      EncontrosDoProfessor clube) {
    this.clube = clube;
    this.turmas = turmas;
    this.aulas = aulas;
    this.reposicoes = reposicoes;
    this.agendas = agendas;
    this.planos = planos;
  }

  public Minhas ver(UsuarioAtual quem) {
    LocalDate hoje = Datas.hoje();
    String hora = LocalTime.now(Datas.ZONA).format(DateTimeFormatter.ofPattern("HH:mm"));
    List<TurmaEmAula> suas =
        turmas.visiveis("frequencia:ver", quem).stream().filter(TurmaEmAula::ativa).toList();
    LocalDate de = hoje.minusDays(DIAS_SEM_REGISTRO);
    LocalDate ate = hoje.plusDays(DIAS_A_FRENTE);
    Periodo periodo =
        new Periodo(agendas.entre(de, ate), aulas.dadasDesde(de), planos.entre(de, ate));
    List<Prevista> semRegistro = new ArrayList<>();
    Prevista proxima = null;
    for (Prevista p : previstas(suas, periodo, hoje, quem)) {
      if (p.fim.compareTo(hora) <= 0) semRegistro.add(p);
      else if (proxima == null)
        proxima =
            new Prevista(
                p.turmaId,
                p.turma,
                p.livro,
                p.data,
                p.inicio,
                p.fim,
                p.alunos,
                p.planejada,
                p.substituindo,
                p.inicio.compareTo(hora) <= 0);
    }
    for (int i = 1; proxima == null && i <= DIAS_A_FRENTE; i++)
      proxima = previstas(suas, periodo, hoje.plusDays(i), quem).stream().findFirst().orElse(null);
    for (int i = 1; i <= DIAS_SEM_REGISTRO; i++)
      semRegistro.addAll(previstas(suas, periodo, hoje.minusDays(i), quem));
    return new Minhas(
        proxima,
        semRegistro,
        reposicoes.comProfessor(quem),
        clube.de(quem, hora, DIAS_SEM_REGISTRO));
  }

  private List<Prevista> previstas(
      List<TurmaEmAula> suas, Periodo x, LocalDate dia, UsuarioAtual quem) {
    List<Prevista> l = new ArrayList<>();
    for (TurmaEmAula t : suas) {
      List<Horario> horarios =
          t.aulasEm(dia).stream().sorted(Comparator.comparing(Horario::inicio)).toList();
      int alunos = t.alunosEm(dia).size();
      if (!x.agenda.temAula(t, dia)) continue;
      if (x.dadas.getOrDefault(t.id(), Set.of()).contains(dia)) continue;
      // Terminada a substituição, o substituto não vê mais a turma: a pendência volta ao titular.
      long quemDa =
          t.substitutoEm(dia)
              .filter(s -> !s.fim().isBefore(Datas.hoje()))
              .map(TurmaEmAula.Substituto::id)
              .orElse(t.professorId());
      if (quemDa != quem.colaboradorId()) continue;
      l.add(
          new Prevista(
              t.id(),
              t.nome(),
              t.livro().nome(),
              dia,
              // Duas aulas da turma no mesmo dia são uma chamada só.
              horarios.getFirst().inicio(),
              horarios.getLast().fim(),
              alunos,
              x.planejadas.getOrDefault(t.id(), Set.of()).contains(dia),
              t.professorId() != quem.colaboradorId(),
              false));
    }
    l.sort(Comparator.comparing(Prevista::inicio));
    return l;
  }
}
