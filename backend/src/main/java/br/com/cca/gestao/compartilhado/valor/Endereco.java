package br.com.cca.gestao.compartilhado.valor;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record Endereco(
    @NotNull @Size(max = 10) String cep,
    @NotNull @Size(max = 200) String logradouro,
    @NotNull @Size(max = 20) String numero,
    @NotNull @Size(max = 100) String complemento,
    @NotNull @Size(max = 100) String bairro,
    @NotNull @Size(max = 100) String cidade,
    @NotNull @Size(max = 2) String uf) {
  public static final Endereco VAZIO = new Endereco("", "", "", "", "", "", "");

  public Endereco limpo() {
    return new Endereco(
        Contatos.digitos(cep),
        logradouro.strip(),
        numero.strip(),
        complemento.strip(),
        bairro.strip(),
        cidade.strip(),
        uf);
  }

  /** Rua, bairro e cidade em uma linha, sem o que estiver em branco. */
  public String emLinha() {
    return Texto.juntar(
        " · ",
        Texto.juntar(", ", logradouro, numero, complemento),
        bairro,
        Texto.juntar("/", cidade, uf));
  }

  public boolean cepValido() {
    return cep.isEmpty() || cep.length() == 8;
  }

  /** Fora de qualquer registro que imprima o objeto. */
  @Override
  public String toString() {
    return "Endereco[…]";
  }
}
