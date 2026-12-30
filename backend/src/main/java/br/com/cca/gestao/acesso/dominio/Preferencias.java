package br.com.cca.gestao.acesso.dominio;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.Set;

public record Preferencias(
    @NotNull @Pattern(regexp = "pt-BR|en|es") String idioma,
    @NotNull @Pattern(regexp = "claro|escuro") String tema,
    int tamanhoTexto,
    boolean menuRecolhido,
    boolean tutorialVisto) {
  private static final Set<Integer> TAMANHOS = Set.of(90, 100, 112, 125);
  public static final Preferencias PADRAO = new Preferencias("pt-BR", "claro", 100, false, false);

  @JsonIgnore
  @AssertTrue
  public boolean isTamanhoAceito() {
    return TAMANHOS.contains(tamanhoTexto);
  }
}
