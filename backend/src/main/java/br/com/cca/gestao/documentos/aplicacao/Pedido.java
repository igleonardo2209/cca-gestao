package br.com.cca.gestao.documentos.aplicacao;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * O que a pessoa pede para emitir.
 *
 * @param de só na declaração de frequência, como {@code ate}
 * @param livro só no certificado: a chave do livro concluído
 */
public record Pedido(
    @NotNull Long alunoId,
    @NotNull Tipo tipo,
    @Size(max = 10) String de,
    @Size(max = 10) String ate,
    @Size(max = 40) String livro) {
  public enum Tipo {
    MATRICULA,
    FREQUENCIA,
    CONCLUSAO,
    HISTORICO
  }
}
