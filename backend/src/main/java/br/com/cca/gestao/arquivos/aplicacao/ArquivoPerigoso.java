package br.com.cca.gestao.arquivos.aplicacao;

/** O antivírus recusou um envio. */
public record ArquivoPerigoso(long usuarioId, String aparelho) {}
