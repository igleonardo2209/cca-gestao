package br.com.cca.gestao.matriculas.aplicacao;

import br.com.cca.gestao.compartilhado.valor.Contatos;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.stream.Stream;

/** O que a secretaria completa sobre o aluno. Nome e nascimento vêm do cadastro. */
public record PessoaDigitada(
    @NotNull @Size(max = 20) String cpf,
    @NotNull @Size(max = 200) String rg,
    @NotNull @Size(max = 200) String orgao,
    @NotNull EstadoCivil estadoCivil,
    @NotNull @Size(max = 200) String profissao,
    @NotNull @Size(max = 200) String endereco,
    @NotNull @Size(max = 200) String bairro,
    @NotNull @Size(max = 20) String cep,
    @NotNull @Size(max = 200) String cidade,
    @NotNull @Size(max = 30) String residencial,
    @NotNull @Size(max = 30) String celular,
    @NotNull @Size(max = 30) String referencia1,
    @NotNull @Size(max = 30) String referencia2,
    Long responsavelId,
    @NotNull @Size(max = 20) String responsavelCpf,
    @NotNull @Size(max = 200) String responsavelRg) {
  public enum EstadoCivil {
    SOLTEIRO,
    CASADO,
    DIVORCIADO,
    VIUVO,
    OUTRO
  }

  PessoaDigitada limpa() {
    boolean com = responsavelId != null;
    return new PessoaDigitada(
        Contatos.digitos(cpf),
        rg.strip(),
        orgao.strip(),
        estadoCivil,
        profissao.strip(),
        endereco.strip(),
        bairro.strip(),
        Contatos.digitos(cep),
        cidade.strip(),
        Contatos.digitos(residencial),
        Contatos.digitos(celular),
        Contatos.digitos(referencia1),
        Contatos.digitos(referencia2),
        responsavelId,
        com ? Contatos.digitos(responsavelCpf) : "",
        com ? responsavelRg.strip() : "");
  }

  boolean valida() {
    return Stream.of(residencial, celular, referencia1, referencia2)
            .allMatch(Contatos::telefoneValido)
        && Stream.of(rg, orgao, profissao, endereco, bairro, cidade, responsavelRg)
            .allMatch(t -> t.length() <= 150)
        && (cep.isEmpty() || cep.length() == 8)
        && Contatos.cpfValido(cpf)
        && Contatos.cpfValido(responsavelCpf);
  }

  /** Sem dado pessoal em registro que imprima o objeto. */
  @Override
  public String toString() {
    return "PessoaDigitada[…]";
  }
}
