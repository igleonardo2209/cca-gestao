package br.com.cca.gestao.dashboard.aplicacao;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Os cartões do dashboard de uma pessoa, na ordem dela.
 *
 * @param atalhos módulos do menu
 */
public record Escolhas(
    @NotNull @Size(max = 40) List<@NotNull @Valid Item> itens,
    @NotNull @Size(max = 40) List<@NotNull @Pattern(regexp = Escolhas.NOME) String> atalhos) {
  static final String NOME = "\\w{1,40}";

  public record Item(
      @NotNull @Pattern(regexp = NOME) String id,
      @NotNull @Pattern(regexp = "[PMG]") String tamanho) {}

  @JsonIgnore
  @AssertTrue
  public boolean isSemRepetir() {
    // As outras regras já recusam a lista vazia de sentido.
    if (itens == null || atalhos == null || itens.contains(null)) return true;
    return itens.stream().map(Item::id).distinct().count() == itens.size()
        && atalhos.stream().distinct().count() == atalhos.size();
  }
}
