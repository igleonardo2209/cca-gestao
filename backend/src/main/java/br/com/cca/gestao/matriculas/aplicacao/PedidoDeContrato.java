package br.com.cca.gestao.matriculas.aplicacao;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * @param modeloId só vale quando a coleção do livro não está em nenhum modelo
 */
public record PedidoDeContrato(
    @NotNull Long alunoId,
    @NotNull @Size(max = 60) String idioma,
    @NotNull Tipo tipo,
    @NotNull Integer ano,
    @NotNull @Size(max = 100) String campanha,
    @NotNull @Valid PessoaDigitada pessoa,
    Long modeloId,
    @NotNull @Valid Condicoes condicoes) {
  public enum Tipo {
    MATRICULA,
    REMATRICULA
  }
}
