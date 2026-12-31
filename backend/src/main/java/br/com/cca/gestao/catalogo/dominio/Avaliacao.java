package br.com.cca.gestao.catalogo.dominio;

import br.com.cca.gestao.compartilhado.erro.Falha;
import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.IntStream;

/**
 * Forma de avaliação de um livro: as provas são as colunas do boletim e os critérios, as linhas.
 * Cada prova vale 100 pontos.
 *
 * @param porProva valores próprios de cada prova, por [prova][critério]; {@code null} quando valem
 *     os do critério em todas
 */
public record Avaliacao(
    Integer unidades,
    Integer unidadesPorProva,
    BigDecimal mediaMinima,
    List<Criterio> criterios,
    List<List<Valor>> porProva) {
  public static final int MAX_UNIDADES = 60;
  private static final Pattern PROVA =
      Pattern.compile("prova|escrita|oral", Pattern.CASE_INSENSITIVE);
  private static final BigDecimal CEM = BigDecimal.valueOf(100);

  /**
   * @param minimo abaixo disto é recuperação naquela prova, mesmo com o total acima da média
   * @param livre em cada turma, o professor divide o que sobra da prova
   * @param tarefas a nota sai das tarefas de casa conferidas
   */
  public record Criterio(
      String nome, BigDecimal pontos, BigDecimal minimo, boolean livre, boolean tarefas) {
    public Criterio {
      nome = nome.trim();
      pontos = limpo(pontos);
      minimo = limpo(minimo);
    }
  }

  /** Quanto um critério vale em uma prova. Pode faltar no rascunho e no critério livre. */
  public record Valor(BigDecimal pontos, BigDecimal minimo) {
    public Valor {
      pontos = limpo(pontos);
      minimo = limpo(minimo);
    }

    private boolean valido() {
      return entre(pontos, CEM) && entre(minimo, pontos == null ? CEM : pontos);
    }
  }

  public Avaliacao {
    mediaMinima = limpo(mediaMinima);
    boolean cada = porProva != null;
    // Com valores por prova, os do critério não valem nada: guardá-los só confundiria.
    criterios =
        criterios.stream()
            .map(c -> cada ? new Criterio(c.nome, null, null, c.livre, c.tarefas) : c)
            .toList();
    porProva = cada ? porProva.stream().map(List::copyOf).toList() : null;
  }

  /** 16 unidades de 2 em 2 são 8 provas. A última pode ficar menor. */
  public static int provas(Integer unidades, Integer porProva) {
    if (unidades == null || porProva == null) return 0;
    if (unidades < 1 || unidades > MAX_UNIDADES || porProva < 1 || porProva > unidades) return 0;
    return (unidades + porProva - 1) / porProva;
  }

  public int provas() {
    return provas(unidades, unidadesPorProva);
  }

  /** As unidades de cada prova: 1-2, 3-4 … 15-16. */
  /** Sem critério de prova, as divisões do boletim são só lacunas de nota. */
  public boolean temProva() {
    return criterios.stream().anyMatch(c -> PROVA.matcher(c.nome()).find());
  }

  public List<String> nomesDasProvas() {
    return IntStream.range(0, provas())
        .mapToObj(i -> {
          int de = i * unidadesPorProva + 1;
          int ate = Math.min(unidades, (i + 1) * unidadesPorProva);
          return de == ate ? String.valueOf(de) : de + "-" + ate;
        })
        .toList();
  }

  /** O que vale também para o rascunho. */
  public void conferir() {
    Falha.exigir(mediaMinima != null && entre(mediaMinima, CEM));
    Falha.exigir(
        unidades == null || provas(unidades, unidadesPorProva == null ? 1 : unidadesPorProva) > 0);
    Falha.exigir(
        unidadesPorProva == null
            || provas(unidades == null ? unidadesPorProva : unidades, unidadesPorProva) > 0);
    Set<String> nomes = new HashSet<>();
    for (Criterio c : criterios)
      Falha.exigir(!c.nome.isEmpty() && nomes.add(c.nome.toLowerCase(Locale.ROOT)));
    Falha.exigir(criterios.stream().filter(Criterio::tarefas).count() <= 1);
    if (porProva == null) {
      for (Criterio c : criterios)
        Falha.exigir(!c.livre && c.pontos != null && new Valor(c.pontos, c.minimo).valido());
      return;
    }
    Falha.exigir(porProva.size() == provas());
    for (List<Valor> prova : porProva) {
      Falha.exigir(prova.size() == criterios.size());
      for (int i = 0; i < prova.size(); i++) {
        Valor v = prova.get(i);
        Falha.exigir(
            v.valido() && (!criterios.get(i).livre || (v.pontos == null && v.minimo == null)));
      }
    }
  }

  /** O que falta para o rascunho poder valer nas turmas. */
  public void conferirParaAtivar() {
    if (provas() == 0) throw new Falha(409, "sem_unidades");
    boolean livre = criterios.stream().anyMatch(Criterio::livre);
    if (porProva != null)
      for (List<Valor> prova : porProva)
        for (int i = 0; i < prova.size(); i++)
          Falha.exigir(prova.get(i).pontos != null || criterios.get(i).livre);
    for (int p = 0; p < provas(); p++) {
      BigDecimal total = total(p);
      // Com critério livre, precisa sobrar o que dividir.
      boolean fecha =
          livre ? total.signum() > 0 && total.compareTo(CEM) < 0 : total.compareTo(CEM) == 0;
      if (!fecha) throw new Falha(409, "total_diferente_100", Map.of("total", total));
    }
  }

  private BigDecimal total(int prova) {
    return IntStream.range(0, criterios.size())
        .mapToObj(
            i -> porProva == null ? criterios.get(i).pontos : porProva.get(prova).get(i).pontos)
        .filter(java.util.Objects::nonNull)
        .reduce(BigDecimal.ZERO, BigDecimal::add);
  }

  /** Até duas casas; {@code null} passa, porque pode faltar. */
  private static boolean entre(BigDecimal v, BigDecimal maximo) {
    return v == null || (v.signum() > 0 && v.compareTo(maximo) <= 0 && v.scale() <= 2);
  }

  /** 25 e 25,00 são o mesmo valor: sem isto, regravar sem mudar nada criaria outra versão. */
  private static BigDecimal limpo(BigDecimal v) {
    if (v == null) return null;
    BigDecimal s = v.stripTrailingZeros();
    return s.scale() < 0 ? s.setScale(0) : s;
  }
}
