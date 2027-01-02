package br.com.cca.gestao.configuracao.aplicacao;

import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** O que se pode pôr entre colchetes no texto do contrato. Os nomes são os mesmos da tela. */
public final class CamposDoContrato {
  public static final String ALUNO = "Aluno";
  public static final String RESPONSAVEL = "Responsável";
  public static final String CURSO = "Curso";
  public static final String ANO = "Ano";
  public static final String EMPRESA = "Empresa";
  public static final String CIDADE = "Cidade";
  public static final String CARGA = "Carga horária";
  public static final String MESES = "Meses";
  public static final String HORAS = "Horas por semana";
  public static final String TOTAL = "Valor total";
  public static final String PARCELAS = "Parcelas";
  public static final String PARCELA = "Valor da parcela";
  public static final String DESCONTO = "Desconto";
  public static final String COM_DESCONTO = "Valor com desconto";
  public static final String PRIMEIRO = "Primeiro vencimento";
  public static final String VENCIMENTO = "Vencimento";
  public static final String MATERIAL = "Valor do material";

  static final List<String> TODOS =
      List.of(
          ALUNO,
          RESPONSAVEL,
          CURSO,
          ANO,
          EMPRESA,
          CIDADE,
          CARGA,
          MESES,
          HORAS,
          TOTAL,
          PARCELAS,
          PARCELA,
          DESCONTO,
          COM_DESCONTO,
          PRIMEIRO,
          VENCIMENTO,
          MATERIAL);

  private static final Pattern ENTRE_COLCHETES = Pattern.compile("\\[([^\\]\\[\\n]{1,40})\\]");
  private static final String PARA_COMPLETAR = "____________";

  private CamposDoContrato() {}

  static List<String> desconhecidos(String texto) {
    return ENTRE_COLCHETES
        .matcher(texto)
        .results()
        .map(m -> m.group(1))
        .filter(n -> !TODOS.contains(n))
        .distinct()
        .toList();
  }

  /**
   * De uma vez só: o que a pessoa digitou não vira outro campo. Vazio vira um espaço para completar
   * à mão.
   */
  public static String preencher(String texto, Map<String, String> valores) {
    return ENTRE_COLCHETES
        .matcher(texto)
        .replaceAll(m -> {
          String valor = valores.get(m.group(1));
          if (valor == null) return Matcher.quoteReplacement(m.group());
          // Asterisco no dado não pode virar negrito.
          String limpo = valor.replace("*", "");
          return Matcher.quoteReplacement(limpo.isEmpty() ? PARA_COMPLETAR : limpo);
        });
  }
}
