package br.com.cca.gestao.turmas.aplicacao;

import br.com.cca.gestao.catalogo.aplicacao.Catalogo.LivroResumo;
import java.time.LocalDate;
import java.util.List;

/**
 * Uma turma em um dos livros dela. Notas, boletim e fechamento trabalham com um de cada vez.
 *
 * @param chave "3" é o livro atual e "3-1" o primeiro, depois que ela passou dele
 * @param professorId o titular; nos livros passados, quem era no fim
 * @param proximoId se ela já passou deste, o livro para onde foi; senão, o da sequência
 * @param esquemaId {@code null} quando o livro não tem avaliação
 * @param emCurso é o livro atual de uma turma ativa
 * @param passado a turma já está em outro livro
 */
public record TurmaNoLivro(
    long turmaId,
    int ciclo,
    String chave,
    String turma,
    int ano,
    long idiomaId,
    String idioma,
    long livroId,
    String livro,
    String nivel,
    Long proximoId,
    String proximo,
    long professorId,
    String professor,
    Long esquemaId,
    boolean emCurso,
    boolean passado,
    List<NoLivro> passagens) {
  /**
   * @param inicio quando começou o livro nesta turma
   * @param fim no livro, e não na turma
   * @param terminou ficou até o fim do livro
   * @param transferido foi para outra turma, que leva as notas dele
   * @param saida por que saiu da turma durante o livro ou no fim dele; {@code null} para quem
   *     seguiu
   * @param desde primeira prova obrigatória, a partir de 1
   */
  public record NoLivro(
      long alunoId,
      LocalDate inicio,
      LocalDate fim,
      boolean terminou,
      boolean transferido,
      String saida,
      int desde) {}

  /** No último infantil, a direção escolhe para onde a turma vai. */
  public TurmaNoLivro seguindoPara(LivroResumo l) {
    return new TurmaNoLivro(
        turmaId,
        ciclo,
        chave,
        turma,
        ano,
        idiomaId,
        idioma,
        livroId,
        livro,
        nivel,
        l.id(),
        l.nome(),
        professorId,
        professor,
        esquemaId,
        emCurso,
        passado,
        passagens);
  }

  /** Quem está na turma; no livro que acabou, quem ficou até o fim. */
  public List<Long> alunos() {
    return passagens.stream()
        .filter(p -> emCurso ? p.fim == null : p.terminou)
        .map(NoLivro::alunoId)
        .distinct()
        .toList();
  }

  public boolean teve(long alunoId) {
    return passagens.stream().anyMatch(p -> p.alunoId == alunoId);
  }

  /** A última passagem do aluno por este livro. */
  public NoLivro passagem(long alunoId) {
    return passagens.stream().filter(p -> p.alunoId == alunoId).reduce((a, b) -> b).orElseThrow();
  }
}
