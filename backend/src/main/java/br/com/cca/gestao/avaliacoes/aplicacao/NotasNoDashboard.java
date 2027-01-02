package br.com.cca.gestao.avaliacoes.aplicacao;

import br.com.cca.gestao.avaliacoes.aplicacao.Quadro.DoAluno;
import br.com.cca.gestao.avaliacoes.dominio.Calculo;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoProva;
import br.com.cca.gestao.avaliacoes.infra.Resultados;
import br.com.cca.gestao.compartilhado.valor.Decimais;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.math.BigDecimal;
import java.math.MathContext;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Porta das notas para o dashboard. Quem chama confere o alcance das turmas. */
@Service
@Transactional(readOnly = true)
public class NotasNoDashboard {
  /**
   * @param turmas média de cada turma, só das que têm
   * @param criterios aproveitamento médio em cada critério, em %
   * @param minima {@code null} quando as turmas usam médias mínimas diferentes
   */
  public record Medias(
      Map<TurmaNoLivro, BigDecimal> turmas, Map<String, BigDecimal> criterios, BigDecimal minima) {}

  private final Quadros quadros;
  private final Resultados resultados;

  NotasNoDashboard(Quadros quadros, Resultados resultados) {
    this.quadros = quadros;
    this.resultados = resultados;
  }

  /**
   * @param l turmas no livro atual
   */
  public Medias medias(Collection<TurmaNoLivro> l) {
    List<TurmaNoLivro> avaliadas = l.stream().filter(t -> t.esquemaId() != null).toList();
    Quadro q = quadros.de(avaliadas);
    Map<TurmaNoLivro, BigDecimal> turmas = new LinkedHashMap<>();
    Map<String, List<BigDecimal>> criterios = new LinkedHashMap<>();
    Set<BigDecimal> minimas = new HashSet<>();
    for (TurmaNoLivro t : avaliadas) {
      minimas.add(Decimais.limpo(q.regras(t).mediaMinima()));
      List<BigDecimal> medias = new ArrayList<>();
      for (long id : t.alunos()) {
        BigDecimal media = Calculo.livro(provas(q, t, id, criterios)).media();
        if (media != null) medias.add(media);
      }
      if (!medias.isEmpty()) turmas.put(t, Calculo.media(medias));
    }
    Map<String, BigDecimal> porCriterio = new LinkedHashMap<>();
    criterios.forEach((nome, v) -> porCriterio.put(nome, Calculo.media(v)));
    return new Medias(turmas, porCriterio, minimas.size() == 1 ? minimas.iterator().next() : null);
  }

  private static List<ResultadoProva> provas(
      Quadro q, TurmaNoLivro t, long alunoId, Map<String, List<BigDecimal>> criterios) {
    List<ResultadoProva> l = new ArrayList<>();
    for (String p : q.provas(t)) {
      List<DoAluno> doAluno = q.doAluno(t, alunoId, p);
      ResultadoProva r = q.julgar(t, alunoId, p, doAluno);
      l.add(r);
      if (r.dispensada()) continue;
      for (DoAluno c : doAluno)
        if (c.nota().valor() != null)
          criterios
              .computeIfAbsent(c.criterio().nome(), k -> new ArrayList<>())
              .add(
                  c.nota()
                      .valor()
                      .multiply(BigDecimal.valueOf(100))
                      .divide(c.criterio().pontos(), MathContext.DECIMAL64));
    }
    return l;
  }

  /** Livros fechados a partir do dia, por resultado: APROVADO ou REPROVADO. */
  public Map<String, Long> fechados(Collection<Long> turmas, LocalDate desde) {
    Map<String, Long> m = new LinkedHashMap<>();
    resultados.contar(turmas, desde).forEach((r, n) -> m.put(r.name(), n));
    return m;
  }
}
