package br.com.cca.gestao.documentos.aplicacao;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * O que a pessoa pede para emitir.
 *
 * @param de só na declaração de frequência, como {@code ate}
 * @param livro só no certificado: a chave do livro concluído
 * @param certificado só no certificado, quando a direção corrige o que veio preenchido
 */
public record Pedido(
    @NotNull Long alunoId,
    @NotNull Tipo tipo,
    @Size(max = 10) String de,
    @Size(max = 10) String ate,
    @Size(max = 40) String livro,
    @Valid Certificado certificado) {
  /** Tudo o que se pode corrigir. Nível vazio sai sem nível. */
  public record Certificado(
      @NotBlank @Size(max = 120) String aluno,
      @NotBlank @Size(max = 80) String livro,
      @NotNull @Size(max = 10) String nivel,
      @NotNull @Size(max = 40) String nivelNome,
      @NotNull @Min(1) @Max(2000) Integer horas,
      @NotBlank @Size(max = 10) String em) {
    /** Sem dado pessoal em registro que imprima o objeto. */
    @Override
    public String toString() {
      return "Certificado[…]";
    }
  }

  public enum Tipo {
    MATRICULA,
    FREQUENCIA,
    CONCLUSAO,
    HISTORICO
  }
}
