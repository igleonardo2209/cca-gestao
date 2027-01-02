package br.com.cca.gestao.avaliacoes.aplicacao;

import br.com.cca.gestao.avaliacoes.dominio.AvaliacaoDaTurma;
import br.com.cca.gestao.avaliacoes.dominio.Calculo;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.NotaCriterio;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.Peca;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoProva;
import br.com.cca.gestao.avaliacoes.infra.Notas.Divisao;
import br.com.cca.gestao.avaliacoes.infra.Notas.Nota;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.CriterioDaProva;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.Regras;
import br.com.cca.gestao.compartilhado.valor.Decimais;
import br.com.cca.gestao.frequencia.aplicacao.AulasNosLivros;
import br.com.cca.gestao.frequencia.aplicacao.AulasNosLivros.Livro;
import br.com.cca.gestao.frequencia.aplicacao.ResumoTarefas;
import br.com.cca.gestao.frequencia.aplicacao.Totais;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas.Origem;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** Tudo o que as notas precisam, lido do banco de uma vez. Daqui em diante é só conta. */
final class Quadro {
  record Prova(long turmaId, int ciclo, String unidades) {}

  private record Celula(long avaliacaoId, long alunoId) {}

  /**
   * @param id {@code null} na avaliação padrão do critério, que passa a existir quando recebe a
   *     primeira nota
   * @param professorId {@code null} na padrão: quem lançar
   * @param thematicId de onde veio; só muda lá
   */
  record Avaliacao(Long id, AvaliacaoDaTurma.Dados dados, Long professorId, Long thematicId) {
    String criterio() {
      return dados.criterio();
    }
  }

  /**
   * Um critério de uma prova, para um aluno.
   *
   * @param trazido as notas são de outra turma do mesmo livro
   * @param calculada nota pelas tarefas de casa, mesmo quando vale a do professor
   */
  record DoAluno(
      CriterioDaProva criterio,
      NotaCriterio nota,
      List<Avaliacao> avaliacoes,
      boolean trazido,
      BigDecimal calculada) {}

  private final Map<Long, Regras> regras;
  private final Map<Prova, List<Avaliacao>> avaliacoes;
  private final Map<Celula, List<Nota>> notas;
  private final Map<Long, Long> comNota;
  private final Map<Prova, Map<String, BigDecimal>> divisoes;
  private final Map<Long, List<Origem>> origens;
  private final AulasNosLivros.Lidas aulas;

  Quadro(
      Map<Long, Regras> regras,
      List<AvaliacaoDaTurma> avaliacoes,
      List<Nota> notas,
      List<Divisao> divisoes,
      Map<Long, List<Origem>> origens,
      AulasNosLivros.Lidas aulas) {
    this.regras = regras;
    this.avaliacoes =
        avaliacoes.stream()
            .collect(
                Collectors.groupingBy(
                    a -> new Prova(a.turmaId(), a.ciclo(), a.prova()),
                    Collectors.mapping(
                        a -> new Avaliacao(a.id(), a.dados(), a.professorId(), a.thematicId()),
                        Collectors.toList())));
    this.notas =
        notas.stream()
            .collect(Collectors.groupingBy(n -> new Celula(n.avaliacaoId(), n.alunoId())));
    this.comNota =
        notas.stream().collect(Collectors.groupingBy(Nota::avaliacaoId, Collectors.counting()));
    this.divisoes =
        divisoes.stream()
            .collect(
                Collectors.groupingBy(
                    d -> new Prova(d.turmaId(), d.ciclo(), d.prova()),
                    Collectors.toMap(Divisao::criterio, Divisao::pontos)));
    this.origens = origens;
    this.aulas = aulas;
  }

  // ── Regras do livro ──

  Regras regras(TurmaNoLivro t) {
    return regras.get(t.esquemaId());
  }

  List<String> provas(TurmaNoLivro t) {
    return t.esquemaId() == null ? List.of() : regras(t).provas();
  }

  private static Prova prova(TurmaNoLivro t, String unidades) {
    return new Prova(t.turmaId(), t.ciclo(), unidades);
  }

  /** Os critérios da prova, já com os pontos que o professor dividiu, mesmo os que valem zero. */
  List<CriterioDaProva> todos(TurmaNoLivro t, String unidades) {
    Map<String, BigDecimal> partes = divisoes.getOrDefault(prova(t, unidades), Map.of());
    return regras(t).criterios().get(provas(t).indexOf(unidades)).stream()
        .map(c ->
            c.livre()
                ? new CriterioDaProva(c.nome(), partes.get(c.nome()), null, true, c.tarefas())
                : c)
        .toList();
  }

  /** O professor ainda não dividiu os pontos que o livro deixa livres. */
  boolean semDivisao(TurmaNoLivro t, String unidades) {
    return todos(t, unidades).stream().anyMatch(c -> c.pontos() == null);
  }

  /** O que o professor deixou com zero não entra na prova. */
  List<CriterioDaProva> criterios(TurmaNoLivro t, String unidades) {
    return todos(t, unidades).stream()
        .filter(c -> c.pontos() == null || c.pontos().signum() > 0)
        .toList();
  }

  // ── Avaliações e notas ──

  /** Só as que já existem. */
  List<Avaliacao> gravadas(TurmaNoLivro t, String unidades) {
    return avaliacoes.getOrDefault(prova(t, unidades), List.of());
  }

  /** Cada critério tem ao menos uma avaliação: a padrão vale os próprios pontos dele. */
  List<Avaliacao> avaliacoes(TurmaNoLivro t, String unidades) {
    List<Avaliacao> existentes = gravadas(t, unidades);
    return criterios(t, unidades).stream()
        .flatMap(c -> {
          List<Avaliacao> proprias =
              existentes.stream().filter(a -> a.criterio().equals(c.nome())).toList();
          return proprias.isEmpty() ? Stream.of(padrao(c)) : proprias.stream();
        })
        .toList();
  }

  static Avaliacao padrao(CriterioDaProva c) {
    return new Avaliacao(
        null,
        new AvaliacaoDaTurma.Dados(c.nome(), c.nome(), "", null, c.pontos(), BigDecimal.ONE),
        null,
        null);
  }

  /** A original e as recuperações, na ordem; vazio sem nota. */
  List<Nota> nota(Avaliacao a, long alunoId) {
    return a.id == null ? List.of() : notas.getOrDefault(new Celula(a.id, alunoId), List.of());
  }

  BigDecimal melhor(Avaliacao a, long alunoId) {
    return Decimais.limpo(
        nota(a, alunoId).stream().map(Nota::valor).max(Comparator.naturalOrder()).orElse(null));
  }

  boolean temNotas(Avaliacao a) {
    return a.id != null && comNota.containsKey(a.id);
  }

  /** A turma já tem nota nesta prova, ou uma avaliação com data que passou. */
  boolean comecou(TurmaNoLivro t, String unidades, LocalDate hoje) {
    return gravadas(t, unidades).stream()
        .anyMatch(a -> temNotas(a) || (a.dados.data() != null && !a.dados.data().isAfter(hoje)));
  }

  // ── Cálculo por aluno ──

  private Stream<Origem> origens(TurmaNoLivro t, long alunoId) {
    return origens.getOrDefault(alunoId, List.of()).stream()
        .filter(o -> o.livroId() == t.livroId() && o.turmaId() != t.turmaId());
  }

  /**
   * A nota é do aluno no livro: quem troca de turma traz as suas, até receber nota na turma nova.
   */
  private List<Avaliacao> trazidas(TurmaNoLivro t, long alunoId, String unidades, String criterio) {
    return origens(t, alunoId)
        .map(o ->
            avaliacoes.getOrDefault(new Prova(o.turmaId(), o.ciclo(), unidades), List.of()).stream()
                .filter(a -> a.criterio().equals(criterio) && !nota(a, alunoId).isEmpty())
                .toList())
        .filter(l -> !l.isEmpty())
        .findFirst()
        .orElse(List.of());
  }

  private Collection<Livro> livros(TurmaNoLivro t, long alunoId) {
    return AulasNosLivros.doLivro(t, origens.get(alunoId));
  }

  Totais frequencia(TurmaNoLivro t, long alunoId) {
    return aulas.frequencia(alunoId, livros(t, alunoId));
  }

  ResumoTarefas tarefas(TurmaNoLivro t, long alunoId) {
    return aulas.tarefas(alunoId, livros(t, alunoId));
  }

  ResumoTarefas tarefas(TurmaNoLivro t, long alunoId, String unidades) {
    return aulas.tarefas(alunoId, livros(t, alunoId), unidades);
  }

  List<DoAluno> doAluno(TurmaNoLivro t, long alunoId, String unidades) {
    List<Avaliacao> daTurma = avaliacoes(t, unidades);
    return criterios(t, unidades).stream()
        .map(c ->
            doAluno(
                t,
                alunoId,
                unidades,
                c,
                daTurma.stream().filter(a -> a.criterio().equals(c.nome())).toList()))
        .toList();
  }

  private DoAluno doAluno(
      TurmaNoLivro t, long alunoId, String unidades, CriterioDaProva c, List<Avaliacao> proprias) {
    // Sem a divisão, não há como dizer quanto o critério vale.
    if (c.pontos() == null)
      return new DoAluno(c, new NotaCriterio(c.nome(), null, null, false), proprias, false, null);
    List<Avaliacao> outras =
        proprias.stream().anyMatch(a -> !nota(a, alunoId).isEmpty())
            ? List.of()
            : trazidas(t, alunoId, unidades, c.nome());
    List<Avaliacao> valem = outras.isEmpty() ? proprias : outras;
    NotaCriterio nota =
        Calculo.criterio(
            c.nome(),
            c.minimo(),
            c.pontos(),
            valem.stream()
                .map(a -> new Peca(a.dados.maximo(), a.dados.peso(), melhor(a, alunoId)))
                .toList());
    ResumoTarefas r = c.tarefas() ? tarefas(t, alunoId, unidades) : null;
    BigDecimal calculada =
        r == null ? null : Calculo.tarefas(r.feitas(), r.parte(), r.naoFeitas(), c.pontos());
    // A nota digitada pelo professor vale mais que a conta.
    if (nota.valor() == null && calculada != null)
      nota = new NotaCriterio(c.nome(), c.minimo(), calculada, true);
    return new DoAluno(c, nota, valem, !outras.isEmpty(), calculada);
  }

  /** Quantas o aluno fez na prova, contando as da turma de onde veio no meio do livro. */
  int recuperacoes(TurmaNoLivro t, long alunoId, String unidades) {
    return Stream.concat(
            Stream.of(prova(t, unidades)),
            origens(t, alunoId).map(o -> new Prova(o.turmaId(), o.ciclo(), unidades)))
        .distinct()
        .flatMap(p -> avaliacoes.getOrDefault(p, List.of()).stream())
        .mapToInt(a -> Math.max(0, nota(a, alunoId).size() - 1))
        .sum();
  }

  /** A nota do critério é a das tarefas de casa. */
  boolean pelasTarefas(DoAluno c, long alunoId) {
    return c.calculada != null && c.avaliacoes.stream().allMatch(a -> nota(a, alunoId).isEmpty());
  }

  /** Prova anterior à entrada do aluno só conta se alguém lançar nota. */
  ResultadoProva julgar(TurmaNoLivro t, long alunoId, String unidades, List<DoAluno> criterios) {
    ResultadoProva r =
        Calculo.prova(criterios.stream().map(DoAluno::nota).toList(), regras(t).mediaMinima());
    boolean opcional = provas(t).indexOf(unidades) + 1 < t.passagem(alunoId).desde();
    return opcional ? r.dispensar() : r;
  }

  List<ResultadoProva> resultados(TurmaNoLivro t, long alunoId) {
    return provas(t).stream().map(p -> julgar(t, alunoId, p, doAluno(t, alunoId, p))).toList();
  }
}
