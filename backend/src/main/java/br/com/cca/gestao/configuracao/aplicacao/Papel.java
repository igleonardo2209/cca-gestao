package br.com.cca.gestao.configuracao.aplicacao;

import br.com.cca.gestao.compartilhado.valor.Mascaras;
import br.com.cca.gestao.compartilhado.valor.Texto;
import java.util.List;
import java.util.stream.Stream;

/** Cabeçalho e rodapé de um documento, só com o que a escola escolheu e já preencheu. */
public record Papel(String nome, String logo, String cabecalho, String rodape, List<Linha> linhas) {
  public record Linha(Impressos.Item item, String valor) {}

  public Papel semLogo() {
    return new Papel(nome, null, cabecalho, rodape, linhas);
  }

  static Papel montar(Instituicao i, Impressos d, List<Impressos.Item> escolhidos) {
    return new Papel(
        i.nomeFantasia(),
        i.logo(),
        d.cabecalho(),
        d.rodape(),
        Stream.of(Impressos.Item.values())
            .filter(escolhidos::contains)
            .map(x -> new Linha(x, valor(i, x)))
            .filter(l -> !l.valor.isEmpty())
            .toList());
  }

  private static String valor(Instituicao i, Impressos.Item item) {
    String cep = i.endereco().cep();
    return switch (item) {
      case RAZAO_SOCIAL -> i.razaoSocial();
      case CNPJ -> Mascaras.cnpj(i.cnpj());
      case ENDERECO ->
          Texto.juntar(
              " · ", i.endereco().emLinha(), cep.isEmpty() ? "" : "CEP " + Mascaras.cep(cep));
      case CONTATO -> Texto.juntar(" · ", Mascaras.telefone(i.telefone()), i.email());
      case RESPONSAVEL -> Texto.juntar(", ", i.responsavel(), i.cargoResponsavel());
      case INFORMACOES -> i.informacoes();
    };
  }
}
