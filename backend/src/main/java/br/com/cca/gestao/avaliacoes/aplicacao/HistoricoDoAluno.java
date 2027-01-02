package br.com.cca.gestao.avaliacoes.aplicacao;

import br.com.cca.gestao.avaliacoes.aplicacao.Boletins.Boletim;
import br.com.cca.gestao.avaliacoes.infra.Resultados;
import br.com.cca.gestao.frequencia.aplicacao.AulasNosLivros;
import br.com.cca.gestao.frequencia.aplicacao.AulasNosLivros.Livro;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas.Origem;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Tudo o que o aluno estudou, para os documentos. Quem chama já conferiu a permissão. */
@Service
@Transactional(readOnly = true)
public class HistoricoDoAluno {
  /**
   * @param em o dia da confirmação do fechamento
   */
  public record LivroTerminado(
      long turmaId,
      int ciclo,
      int ano,
      String idioma,
      String livro,
      String nivel,
      BigDecimal media,
      long presencas,
      long faltas,
      String resultado,
      LocalDate em) {
    public boolean aprovado() {
      return "APROVADO".equals(resultado);
    }

    public Livro naTurma() {
      return new Livro(turmaId, ciclo);
    }
  }

  private final Resultados resultados;
  private final LivrosDasTurmas livros;
  private final Boletins boletins;

  HistoricoDoAluno(Resultados resultados, LivrosDasTurmas livros, Boletins boletins) {
    this.resultados = resultados;
    this.livros = livros;
    this.boletins = boletins;
  }

  public List<LivroTerminado> terminados(long alunoId) {
    return resultados.terminados(alunoId);
  }

  public boolean temBoletim(long alunoId) {
    return !comBoletim(alunoId).isEmpty();
  }

  /** Um por livro, do primeiro ao atual. */
  public Map<Livro, Boletim> boletins(long alunoId) {
    List<TurmaNoLivro> l = comBoletim(alunoId);
    List<Boletim> prontos = boletins.paraImprimir(l, alunoId);
    Map<Livro, Boletim> m = new LinkedHashMap<>();
    for (int i = 0; i < l.size(); i++) m.put(livro(l.get(i)), prontos.get(i));
    return m;
  }

  /** Quem trocou de turma no meio do livro tem um boletim só, o da última. */
  private List<TurmaNoLivro> comBoletim(long alunoId) {
    List<TurmaNoLivro> feitos =
        livros.porOndePassou(alunoId).stream()
            .filter(t -> t.esquemaId() != null)
            .filter(t ->
                t.passagens().stream().anyMatch(p -> p.alunoId() == alunoId && !p.transferido()))
            .toList();
    List<Origem> origens = livros.origens(List.of(alunoId)).getOrDefault(alunoId, List.of());
    return feitos.stream()
        .filter(t -> feitos.stream().noneMatch(x -> continua(x, t, alunoId, origens)))
        .sorted(
            Comparator.comparing((TurmaNoLivro t) -> t.passagem(alunoId).inicio())
                .thenComparing(TurmaNoLivro::turmaId)
                .thenComparing(TurmaNoLivro::ciclo))
        .toList();
  }

  private static boolean continua(
      TurmaNoLivro x, TurmaNoLivro t, long alunoId, List<Origem> origens) {
    return x.passagem(alunoId).inicio().isAfter(t.passagem(alunoId).inicio())
        && AulasNosLivros.doLivro(x, origens).contains(livro(t));
  }

  private static Livro livro(TurmaNoLivro t) {
    return new Livro(t.turmaId(), t.ciclo());
  }
}
