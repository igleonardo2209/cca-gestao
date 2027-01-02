package br.com.cca.gestao.turmas.aplicacao;

import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Horario;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * O que as aulas precisam saber da turma.
 *
 * @param livros do primeiro ao atual
 */
public record TurmaEmAula(
    long id,
    String nome,
    String emoji,
    long idiomaId,
    String idioma,
    int ano,
    boolean ativa,
    List<Horario> horarios,
    long professorId,
    Integer metaPaginas,
    List<LivroEmAula> livros,
    List<Passagem> passagens,
    List<Substituto> substitutos) {
  /**
   * @param paginas total do livro; {@code null} sem cadastro
   * @param unidades {@code null} quando a turma não tem avaliação
   * @param inicio quando a turma começou o livro
   * @param fim {@code null} no atual
   */
  public record LivroEmAula(
      int ciclo,
      long livroId,
      String nome,
      long professorId,
      Integer paginas,
      Integer unidades,
      boolean contaTarefas,
      LocalDate inicio,
      LocalDate fim) {}

  public record Passagem(long alunoId, LocalDate inicio, LocalDate fim) {}

  public record Substituto(long id, long titularId, LocalDate inicio, LocalDate fim) {
    boolean em(LocalDate dia) {
      return !inicio.isAfter(dia) && !fim.isBefore(dia);
    }
  }

  public LivroEmAula livro() {
    return livros.getLast();
  }

  public LivroEmAula livroEm(LocalDate dia) {
    return livros.stream()
        .filter(l -> l.fim == null || !dia.isAfter(l.fim))
        .findFirst()
        .orElse(livro());
  }

  /** Quem estava na turma no dia. Quem saiu naquela data já não entra. */
  public List<Long> alunosEm(LocalDate dia) {
    return passagens.stream()
        .filter(p -> !p.inicio.isAfter(dia) && (p.fim == null || p.fim.isAfter(dia)))
        .map(Passagem::alunoId)
        .distinct()
        .toList();
  }

  /** Quem alcança todas as turmas, sempre; os outros, quando dão a aula do dia. */
  public boolean alcanca(String permissao, LocalDate dia, UsuarioAtual quem) {
    Alcance a = quem.permissoes().get(permissao);
    return ativa && (a == Alcance.TODOS || (a != null && daAula(quem.colaboradorId(), dia)));
  }

  public boolean temAgora(long alunoId) {
    return ativa && passagens.stream().anyMatch(p -> p.alunoId == alunoId && p.fim == null);
  }

  public List<Horario> aulasEm(LocalDate dia) {
    if (dia.getYear() < ano) return List.of();
    return horarios.stream().filter(h -> h.dia() == dia.getDayOfWeek().getValue()).toList();
  }

  public Optional<Substituto> substitutoEm(LocalDate dia) {
    return substitutos.stream().filter(s -> s.em(dia)).findFirst();
  }

  /** Quem dá a aula do dia. */
  public long quemDa(LocalDate dia) {
    return substitutoEm(dia).map(Substituto::id).orElse(professorId);
  }

  /** Quem deu, ou daria, a aula de um dia que pode ser de um livro passado. */
  public long quemDeu(LocalDate dia) {
    return substitutoEm(dia).map(Substituto::id).orElse(livroEm(dia).professorId());
  }

  /** O titular, em qualquer data; o substituto, só no período dele. */
  public boolean daAula(long colaboradorId, LocalDate dia) {
    return professorId == colaboradorId
        || substitutos.stream().anyMatch(s -> s.id == colaboradorId && s.em(dia));
  }
}
