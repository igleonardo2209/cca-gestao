package br.com.cca.gestao.acesso.dominio;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.Set;

/**
 * @param somSolicitacoes nulo é ligado: quem nunca escolheu ouve o som (D92)
 */
public record Preferencias(
    @NotNull @Pattern(regexp = "pt-BR|en|es") String idioma,
    @NotNull @Pattern(regexp = "claro|escuro") String tema,
    int tamanhoTexto,
    boolean menuRecolhido,
    boolean tutorialVisto,
    Boolean somSolicitacoes) {
  private static final Set<Integer> TAMANHOS = Set.of(90, 100, 112, 125);
  public static final Preferencias PADRAO =
      new Preferencias("pt-BR", "claro", 100, false, false, null);

  @JsonIgnore
  @AssertTrue
  public boolean isTamanhoAceito() {
    return TAMANHOS.contains(tamanhoTexto);
  }
}
