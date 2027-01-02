package br.com.cca.gestao.matriculas.aplicacao;

import java.time.LocalDate;

public record ContratoResumo(
    long id,
    String numero,
    long alunoId,
    String aluno,
    String codigo,
    PedidoDeContrato.Tipo tipo,
    int ano,
    String idioma,
    String livro,
    LocalDate data,
    String situacao,
    LocalDate assinadoEm,
    boolean comCopia) {
  /** Sem dado pessoal em registro que imprima o objeto. */
  @Override
  public String toString() {
    return "ContratoResumo[" + numero + "]";
  }
}
