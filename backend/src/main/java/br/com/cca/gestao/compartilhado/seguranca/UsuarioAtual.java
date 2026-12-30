package br.com.cca.gestao.compartilhado.seguranca;

import java.util.Map;
import java.util.Optional;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

/** Quem está fazendo o pedido, montado a cada pedido a partir do banco. */
public record UsuarioAtual(
    long id,
    long colaboradorId,
    String nome,
    Cargo cargo,
    Map<String, Alcance> permissoes,
    boolean senhaPendente,
    long sessaoId,
    Aparelho aparelho) {

  public static Optional<UsuarioAtual> buscar() {
    Authentication a = SecurityContextHolder.getContext().getAuthentication();
    return a != null && a.getPrincipal() instanceof UsuarioAtual u
        ? Optional.of(u)
        : Optional.empty();
  }

  public boolean pode(String permissao) {
    return permissoes.containsKey(permissao);
  }

  /** Nome e endereço ficam fora de qualquer registro que imprima o objeto. */
  @Override
  public String toString() {
    return "UsuarioAtual[" + id + "]";
  }
}
