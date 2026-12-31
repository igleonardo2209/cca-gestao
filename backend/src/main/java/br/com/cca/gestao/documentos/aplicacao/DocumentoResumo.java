package br.com.cca.gestao.documentos.aplicacao;

import java.time.LocalDate;

/**
 * Uma linha da lista de documentos emitidos.
 *
 * @param livro só no certificado
 */
public record DocumentoResumo(
    long id,
    String numero,
    Pedido.Tipo tipo,
    String aluno,
    String codigo,
    String livro,
    LocalDate data,
    String por,
    boolean valido) {}
