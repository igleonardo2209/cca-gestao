package br.com.cca.gestao.configuracao.aplicacao;

import br.com.cca.gestao.compartilhado.valor.Contatos;
import br.com.cca.gestao.compartilhado.valor.Endereco;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Dados oficiais da escola, usados em boletins, declarações e certificados.
 *
 * @param logo imagem em {@code data:}; {@code null} para a que vem com o sistema
 */
public record Instituicao(
    @NotNull @Size(max = 200) String nomeFantasia,
    @NotNull @Size(max = 200) String razaoSocial,
    @NotNull @Size(max = 30) String cnpj,
    @NotNull @Size(max = 30) String telefone,
    @NotNull @Size(max = 200) String email,
    @NotNull @Size(max = 200) String responsavel,
    @NotNull @Size(max = 200) String cargoResponsavel,
    @NotNull @Size(max = 2000) String informacoes,
    @NotNull @Valid Endereco endereco,
    String logo) {
  /** Do contrato da escola. O que ela ainda não informou fica vazio. */
  static final Instituicao INICIAL =
      new Instituicao(
          "CCA — English School",
          "CCA IDIOMAS EIRELI",
          "27044500000181",
          "",
          "",
          "",
          "",
          "",
          new Endereco(
              "", "QD 01 MR 06 LOTE 29", "", "SOBRELOJA", "SETOR LESTE", "Planaltina", "GO"),
          null);

  Instituicao limpa() {
    return new Instituicao(
        nomeFantasia.strip(),
        razaoSocial.strip(),
        Contatos.limparCnpj(cnpj),
        Contatos.digitos(telefone),
        email.strip(),
        responsavel.strip(),
        cargoResponsavel.strip(),
        informacoes.strip(),
        endereco.limpo(),
        logo);
  }

  boolean valida() {
    return !nomeFantasia.isEmpty()
        && Contatos.cnpjValido(cnpj)
        && Contatos.telefoneValido(telefone)
        && Contatos.emailValido(email)
        && endereco.cepValido()
        && informacoes.length() <= 1000;
  }
}
