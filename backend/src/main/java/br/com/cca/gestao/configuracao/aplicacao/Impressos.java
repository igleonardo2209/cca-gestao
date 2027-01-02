package br.com.cca.gestao.configuracao.aplicacao;

import com.fasterxml.jackson.annotation.JsonValue;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Set;

/** O que a escola quer no cabeçalho e no rodapé dos papéis dela. */
public record Impressos(
    @NotNull @Size(max = 1000) String cabecalho,
    @NotNull @Size(max = 1000) String rodape,
    @NotNull @Size(max = 6) List<@NotNull Item> boletins,
    @NotNull @Size(max = 6) List<@NotNull Item> certificados) {
  /** Na ordem em que aparecem. */
  public enum Item {
    RAZAO_SOCIAL("razaoSocial"),
    CNPJ("cnpj"),
    ENDERECO("endereco"),
    CONTATO("contato"),
    RESPONSAVEL("responsavel"),
    INFORMACOES("informacoes");

    private final String nome;

    Item(String nome) {
      this.nome = nome;
    }

    @JsonValue
    public String nome() {
      return nome;
    }
  }

  static final Impressos INICIAL =
      new Impressos(
          "",
          "",
          List.of(Item.CONTATO),
          List.of(Item.RAZAO_SOCIAL, Item.CNPJ, Item.ENDERECO, Item.CONTATO, Item.RESPONSAVEL));

  Impressos limpos() {
    return new Impressos(cabecalho.strip(), rodape.strip(), boletins, certificados);
  }

  boolean validos() {
    return cabecalho.length() <= 300
        && rodape.length() <= 300
        && semRepetir(boletins)
        && semRepetir(certificados);
  }

  private static boolean semRepetir(List<Item> l) {
    return Set.copyOf(l).size() == l.size();
  }
}
