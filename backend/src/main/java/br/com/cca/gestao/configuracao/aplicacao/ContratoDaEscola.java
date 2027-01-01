package br.com.cca.gestao.configuracao.aplicacao;

import br.com.cca.gestao.compartilhado.erro.Falha;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * O texto do contrato e os modelos com os valores.
 *
 * @param empresa como ela aparece no topo do contrato
 * @param descontoMaximo por mês, em centavos; acima dele só quem tem acesso total emite. Vazio é
 *     sem limite (D148)
 */
public record ContratoDaEscola(
    @NotNull @Size(max = 200) String empresa,
    @NotNull @Size(max = 4000) String quadro,
    @NotNull @Size(max = 31_000) String texto,
    @NotNull @Size(max = 20) List<@NotNull @Valid Modelo> modelos,
    @Min(0) @Max(ContratoDaEscola.MAX_VALOR) Integer descontoMaximo) {
  /** Um milhão de reais, em centavos: acima disso é erro de digitação. */
  public static final int MAX_VALOR = 100_000_000;

  /** A mensalidade sem desconto é fixa. O modelo vale para as coleções de livros marcadas nele. */
  public record Modelo(
      @NotNull Long id,
      @NotNull @Size(max = 100) String nome,
      @NotNull @Size(max = 100) List<@NotNull @Size(max = 200) String> colecoes,
      @NotNull @Valid Condicoes condicoes) {
    Modelo limpo() {
      return new Modelo(
          id,
          nome.strip(),
          colecoes.stream().map(String::strip).filter(c -> !c.isEmpty()).toList(),
          condicoes);
    }

    public boolean serve(String colecao) {
      return colecoes.stream().anyMatch(c -> igual(c).equals(igual(colecao)));
    }
  }

  /** O desconto e o valor do livro ficam de fora: são digitados em cada contrato. */
  public record Condicoes(
      @NotNull @Min(1) @Max(2000) Integer cargaHoraria,
      @NotNull @Min(1) @Max(60) Integer meses,
      @NotNull @Min(1) @Max(40) Integer horasSemana,
      @NotNull Boolean materialIncluso,
      @NotNull @Min(1) @Max(60) Integer parcelas,
      @NotNull @Min(1) @Max(MAX_VALOR) Integer parcela,
      @NotNull @Min(1) @Max(31) Integer primeiroDia,
      @NotNull @Min(1) @Max(31) Integer dia) {}

  private static String igual(String colecao) {
    return colecao.strip().toLowerCase(Locale.ROOT);
  }

  /** Os modelos são sempre os mesmos: muda o que está dentro deles. */
  ContratoDaEscola limpo(List<Modelo> atuais) {
    List<Modelo> l = new ArrayList<>();
    for (Modelo a : atuais)
      l.add(
          modelos.stream()
              .filter(m -> m.id.equals(a.id))
              .findFirst()
              .orElseThrow(Falha::invalido)
              .limpo());
    return new ContratoDaEscola(empresa.strip(), quadro.strip(), texto.strip(), l, descontoMaximo);
  }

  void conferir() {
    List<String> colecoes =
        modelos.stream().flatMap(m -> m.colecoes.stream()).map(ContratoDaEscola::igual).toList();
    Falha.exigir(
        !empresa.isEmpty()
            && empresa.length() <= 150
            && !quadro.isEmpty()
            && quadro.length() <= 3000
            && !texto.isEmpty()
            && texto.length() <= 30_000
            && modelos.stream().allMatch(m -> !m.nome.isEmpty() && m.nome.length() <= 80)
            && colecoes.stream().allMatch(c -> c.length() <= 120)
            // Uma coleção em dois modelos teria duas mensalidades.
            && colecoes.stream().distinct().count() == colecoes.size());
    List<String> errados = CamposDoContrato.desconhecidos(quadro + "\n" + texto);
    if (!errados.isEmpty())
      throw new Falha(400, "campo_desconhecido", Map.of("campos", String.join(", ", errados)));
  }
}
