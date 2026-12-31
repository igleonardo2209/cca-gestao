package br.com.cca.gestao.relatorios.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.NoCadastro;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Texto;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Um pedido de relatório: quem pediu, os filtros já conferidos e o que quase todos usam. */
final class Consulta {
  private record Livro(long turmaId, int ciclo) {}

  private final UsuarioAtual quem;
  private final Filtros filtros;
  private final Filtros.Periodo periodo;
  private final Map<Long, NoCadastro> alunos;
  private final Map<Livro, TurmaNoLivro> livros;
  private final Map<Long, String> nomes;
  private final Set<Long> achados;
  private final Integer ano;
  private final Long turma;
  private final Long livro;
  private final Long professor;
  private final Double min;
  private final Double max;

  /**
   * @param periodo {@code null} nos relatórios sem período
   * @param livros todos os das turmas ao alcance, sem filtro
   * @param nomes da equipe
   */
  Consulta(
      UsuarioAtual quem,
      Filtros f,
      Filtros.Periodo periodo,
      List<NoCadastro> alunos,
      List<TurmaNoLivro> livros,
      Map<Long, String> nomes) {
    this.quem = quem;
    this.filtros = f;
    this.periodo = periodo;
    this.alunos =
        alunos.stream().collect(Collectors.toMap(a -> a.aluno().id(), Function.identity()));
    this.livros =
        livros.stream()
            .collect(Collectors.toMap(t -> new Livro(t.turmaId(), t.ciclo()), Function.identity()));
    this.nomes = nomes;
    this.ano = f.anoEscolhido();
    this.turma = Filtros.numero(f.turma());
    this.livro = Filtros.numero(f.livro());
    this.professor = Filtros.numero(f.professor());
    this.min = Filtros.decimal(f.min());
    this.max = Filtros.decimal(f.max());
    this.achados = Filtros.vazio(f.aluno()) ? null : comecamCom(alunos, f.aluno());
  }

  private static Set<Long> comecamCom(List<NoCadastro> alunos, String digitado) {
    String termo = Texto.semAcento(digitado);
    return alunos.stream()
        .map(NoCadastro::aluno)
        .filter(a ->
            Texto.semAcento(a.nome()).startsWith(termo)
                || Texto.semAcento(a.codigo()).startsWith(termo))
        .map(AlunoResumo::id)
        .collect(Collectors.toSet());
  }

  UsuarioAtual quem() {
    return quem;
  }

  LocalDate de() {
    return periodo.de();
  }

  LocalDate ate() {
    return periodo.ate();
  }

  boolean noPeriodo(LocalDate dia) {
    return tocaOPeriodo(dia, dia);
  }

  /**
   * @param fim {@code null} enquanto dura
   */
  boolean tocaOPeriodo(LocalDate inicio, LocalDate fim) {
    return !inicio.isAfter(ate()) && (fim == null || !fim.isBefore(de()));
  }

  // ── Turmas ──

  boolean passa(TurmaNoLivro t) {
    return igual(filtros.idioma(), t.idioma())
        && igual(filtros.nivel(), t.nivel())
        && turma(t.turmaId())
        && (livro == null || livro == t.livroId())
        && professor(t.professorId());
  }

  /** O livro da turma, se ela está ao alcance e passa nos filtros; senão {@code null}. */
  TurmaNoLivro livro(long turmaId, int ciclo) {
    TurmaNoLivro t = livros.get(new Livro(turmaId, ciclo));
    return t != null && passa(t) ? t : null;
  }

  /** Todos os livros das turmas ao alcance que passam nos filtros. */
  List<TurmaNoLivro> livros() {
    return livros.values().stream().filter(this::passa).sorted(Consulta::ordem).toList();
  }

  /** O livro atual de cada turma, com ou sem os filtros. */
  List<TurmaNoLivro> atuais(boolean filtrados) {
    return livros.values().stream()
        .filter(t -> !t.passado() && (!filtrados || passa(t)))
        .sorted(Consulta::ordem)
        .toList();
  }

  private static int ordem(TurmaNoLivro a, TurmaNoLivro b) {
    int n = Long.compare(a.turmaId(), b.turmaId());
    return n != 0 ? n : Integer.compare(a.ciclo(), b.ciclo());
  }

  // ── Alunos ──

  List<NoCadastro> cadastro() {
    return alunos.values().stream()
        .sorted((a, b) -> Long.compare(a.aluno().id(), b.aluno().id()))
        .toList();
  }

  AlunoResumo aluno(long id) {
    return alunos.get(id).aluno();
  }

  /** Se o nome ou o código do aluno começa com o que foi digitado. */
  boolean procurado(long alunoId) {
    return achados == null || achados.contains(alunoId);
  }

  // ── Outros filtros ──

  boolean idioma(String v) {
    return igual(filtros.idioma(), v);
  }

  boolean nivel(String v) {
    return igual(filtros.nivel(), v);
  }

  boolean turma(long id) {
    return turma == null || turma == id;
  }

  boolean professor(long id) {
    return professor == null || professor == id;
  }

  boolean ano(int v) {
    return ano == null || ano == v;
  }

  boolean situacao(String v) {
    return igual(filtros.situacao(), v);
  }

  /** Com faixa informada, quem ainda não tem o número fica de fora. */
  boolean faixa(Number v) {
    if (min == null && max == null) return true;
    return v != null
        && (min == null || v.doubleValue() >= min)
        && (max == null || v.doubleValue() <= max);
  }

  boolean porTurma() {
    return turma != null || livro != null || professor != null;
  }

  /** Só aparece quem tem idioma definido. */
  boolean porIdioma() {
    return porTurma() || !Filtros.vazio(filtros.idioma()) || !Filtros.vazio(filtros.nivel());
  }

  String nome(Long colaboradorId) {
    return colaboradorId == null ? null : nomes.get(colaboradorId);
  }

  private static boolean igual(String filtro, String valor) {
    return Filtros.vazio(filtro) || Objects.equals(filtro, valor);
  }
}
