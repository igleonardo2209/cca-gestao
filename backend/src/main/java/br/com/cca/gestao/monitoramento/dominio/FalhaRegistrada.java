package br.com.cca.gestao.monitoramento.dominio;

import java.time.Instant;

/**
 * Uma falha e quantas vezes ela aconteceu.
 *
 * @param voltou já tinha sido resolvida e aconteceu de novo
 */
public record FalhaRegistrada(
    long id,
    Causa causa,
    String onde,
    String detalhe,
    String pedido,
    int vezes,
    Instant primeira,
    Instant ultima,
    boolean aberta,
    boolean voltou,
    Resolvida resolvida) {
  public record Resolvida(String por, Instant em, String nota) {}
}
