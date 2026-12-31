package br.com.cca.gestao.avaliacoes.aplicacao;

import br.com.cca.gestao.avaliacoes.dominio.AvaliacaoDaTurma;
import br.com.cca.gestao.avaliacoes.dominio.Calculo;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoLivro;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoProva;
import br.com.cca.gestao.avaliacoes.infra.AvaliacaoRepository;
import br.com.cca.gestao.avaliacoes.infra.Notas;
import br.com.cca.gestao.avaliacoes.infra.Notas.Nota;
import br.com.cca.gestao.avaliacoes.infra.Resultados;
import br.com.cca.gestao.compartilhado.valor.Decimais;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Porta das notas para os relatórios. Quem chama confere o alcance das turmas. */
@Service
@Transactional(readOnly = true)
public class NotasNosRelatorios {
  /**
   * @param abaixo critérios abaixo do mínimo deles
   */
  public record NaProva(
      String unidades,
      BigDecimal total,
      boolean completa,
      List<String> abaixo,
      String situacao,
      int recuperacoes) {}

  public record NoLivro(long alunoId, BigDecimal media, String situacao, List<NaProva> provas) {}

  public record LivroAvaliado(TurmaNoLivro turma, BigDecimal minima, List<NoLivro> alunos) {}

  /**
   * @param data da avaliação ou, sem ela, do lançamento
   * @param nota a que vale: a maior entre a original e as recuperações
   */
  public record NotaLancada(
      TurmaNoLivro turma,
      LocalDate data,
      long alunoId,
      String unidades,
      String avaliacao,
      Long professorId,
      BigDecimal original,
      int recuperacoes,
      BigDecimal nota,
      BigDecimal maximo) {}

  /** Um livro já fechado, como estava no dia da confirmação. */
  public record ResultadoFinal(
      long turmaId,
      int ciclo,
      long alunoId,
      int ano,
      String idioma,
      String livro,
      String professor,
      BigDecimal media,
      long presencas,
      long faltas,
      String resultado) {}

  /** O que cada aluno tem em cada livro, mesmo que já tenha saído da turma. */
  public static final class Andamento {
    private final Quadro quadro;

    private Andamento(Quadro quadro) {
      this.quadro = quadro;
    }

    /** {@code null} sem prova completa ou sem avaliação. */
    public BigDecimal media(TurmaNoLivro t, long alunoId) {
      return t.esquemaId() == null ? null : Calculo.livro(quadro.resultados(t, alunoId)).media();
    }

    /** {@code null} sem aulas. */
    public Double frequencia(TurmaNoLivro t, long alunoId) {
      return quadro.frequencia(t, alunoId).percentual();
    }
  }

  private record DoAluno(long avaliacaoId, long alunoId) {}

  private final Quadros quadros;
  private final AvaliacaoRepository avaliacoes;
  private final Notas notas;
  private final Resultados resultados;

  NotasNosRelatorios(
      Quadros quadros, AvaliacaoRepository avaliacoes, Notas notas, Resultados resultados) {
    this.quadros = quadros;
    this.avaliacoes = avaliacoes;
    this.notas = notas;
    this.resultados = resultados;
  }

  public Andamento andamento(Collection<TurmaNoLivro> l) {
    return new Andamento(quadros.de(l));
  }

  public List<ResultadoFinal> finais() {
    return resultados.todos();
  }

  /** Só os livros com avaliação. */
  public List<LivroAvaliado> medias(Collection<TurmaNoLivro> l) {
    Quadro q = quadros.de(l);
    return l.stream()
        .filter(t -> t.esquemaId() != null)
        .map(t ->
            new LivroAvaliado(
                t,
                q.regras(t).mediaMinima(),
                t.alunos().stream().map(id -> noLivro(q, t, id)).toList()))
        .toList();
  }

  private static NoLivro noLivro(Quadro q, TurmaNoLivro t, long id) {
    List<String> provas = q.provas(t);
    List<ResultadoProva> r = q.resultados(t, id);
    ResultadoLivro livro = Calculo.livro(r);
    return new NoLivro(
        id,
        livro.media(),
        livro.situacao().name(),
        IntStream.range(0, r.size())
            .mapToObj(i ->
                new NaProva(
                    provas.get(i),
                    r.get(i).total(),
                    r.get(i).completa(),
                    r.get(i).abaixo(),
                    r.get(i).situacao().name(),
                    q.recuperacoes(t, id, provas.get(i))))
            .toList());
  }

  /** Cada nota lançada, na ordem das avaliações. */
  public List<NotaLancada> lancadas(Collection<TurmaNoLivro> l) {
    List<Long> turmas = l.stream().map(TurmaNoLivro::turmaId).distinct().toList();
    Map<TurmaNoLivro, List<AvaliacaoDaTurma>> porLivro = porLivro(l, turmas);
    Map<Long, Map<DoAluno, List<Nota>>> porAvaliacao =
        notas.das(turmas).stream()
            .collect(
                Collectors.groupingBy(
                    Nota::avaliacaoId,
                    Collectors.groupingBy(n -> new DoAluno(n.avaliacaoId(), n.alunoId()))));
    List<NotaLancada> r = new ArrayList<>();
    porLivro.forEach((t, suas) -> {
      for (AvaliacaoDaTurma a : suas)
        porAvaliacao
            .getOrDefault(a.id(), Map.of())
            .forEach((x, n) -> r.add(lancada(t, a, x.alunoId, n)));
    });
    return r;
  }

  private Map<TurmaNoLivro, List<AvaliacaoDaTurma>> porLivro(
      Collection<TurmaNoLivro> l, List<Long> turmas) {
    Map<String, TurmaNoLivro> livros =
        l.stream().collect(Collectors.toMap(t -> t.turmaId() + "-" + t.ciclo(), t -> t));
    return avaliacoes.findByTurmaIdInOrderById(turmas).stream()
        .filter(a -> livros.containsKey(a.turmaId() + "-" + a.ciclo()))
        .collect(Collectors.groupingBy(a -> livros.get(a.turmaId() + "-" + a.ciclo())));
  }

  private static NotaLancada lancada(
      TurmaNoLivro t, AvaliacaoDaTurma a, long alunoId, List<Nota> n) {
    AvaliacaoDaTurma.Dados d = a.dados();
    return new NotaLancada(
        t,
        d.data() == null ? n.getFirst().data() : d.data(),
        alunoId,
        a.prova(),
        d.nome(),
        a.professorId(),
        Decimais.limpo(n.getFirst().valor()),
        n.size() - 1,
        Decimais.limpo(n.stream().map(Nota::valor).max(Comparator.naturalOrder()).orElseThrow()),
        Decimais.limpo(d.maximo()));
  }
}
