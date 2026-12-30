package br.com.cca.gestao.frequencia.aplicacao;

import br.com.cca.gestao.anoletivo.aplicacao.AnosLetivos;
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
      boolean substituindo,
      boolean agora) {}

  public record Minhas(
      Prevista proxima, List<Prevista> semRegistro, List<Reposicoes.Vista> reposicoes) {}

  private final TurmasEmAula turmas;
  private final LeituraDeAulas aulas;
  private final Reposicoes reposicoes;
  private final AnosLetivos anos;

  AulasDoProfessor(
      TurmasEmAula turmas, LeituraDeAulas aulas, Reposicoes reposicoes, AnosLetivos anos) {
    this.turmas = turmas;
    this.aulas = aulas;
    this.reposicoes = reposicoes;
    this.anos = anos;
  }

  public Minhas ver(UsuarioAtual quem) {
    LocalDate hoje = Datas.hoje();
    String hora = LocalTime.now(Datas.ZONA).format(DateTimeFormatter.ofPattern("HH:mm"));
    List<TurmaEmAula> suas =
        turmas.visiveis("frequencia:ver", quem).stream().filter(TurmaEmAula::ativa).toList();
    Map<Long, Set<LocalDate>> dadas = aulas.dadasDesde(hoje.minusDays(DIAS_SEM_REGISTRO));
    List<Prevista> semRegistro = new ArrayList<>();
    Prevista proxima = null;
    for (Prevista p : previstas(suas, dadas, hoje, quem)) {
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
                p.substituindo,
                p.inicio.compareTo(hora) <= 0);
    }
    for (int i = 1; proxima == null && i <= DIAS_A_FRENTE; i++)
      proxima = previstas(suas, dadas, hoje.plusDays(i), quem).stream().findFirst().orElse(null);
    for (int i = 1; i <= DIAS_SEM_REGISTRO; i++)
      semRegistro.addAll(previstas(suas, dadas, hoje.minusDays(i), quem));
    return new Minhas(proxima, semRegistro, reposicoes.comProfessor(quem));
  }

  private List<Prevista> previstas(
      List<TurmaEmAula> suas, Map<Long, Set<LocalDate>> dadas, LocalDate dia, UsuarioAtual quem) {
    if (!anos.letivo(dia)) return List.of();
    List<Prevista> l = new ArrayList<>();
    for (TurmaEmAula t : suas) {
      List<Horario> horarios =
          t.aulasEm(dia).stream().sorted(Comparator.comparing(Horario::inicio)).toList();
      int alunos = t.alunosEm(dia).size();
      if (horarios.isEmpty() || alunos == 0) continue;
      if (dadas.getOrDefault(t.id(), Set.of()).contains(dia)) continue;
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
              t.professorId() != quem.colaboradorId(),
              false));
    }
    l.sort(Comparator.comparing(Prevista::inicio));
    return l;
  }
}
