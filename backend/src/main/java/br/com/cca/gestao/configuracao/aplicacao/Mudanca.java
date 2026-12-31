package br.com.cca.gestao.configuracao.aplicacao;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.Objects;

/**
 * Uma linha do histórico das configurações.
 *
 * @param campo chave de tradução
 * @param item parte do campo, também chave de tradução
 * @param nome parte do campo com nome escrito pela escola
 * @param trocado só diz que mudou: o conteúdo não cabe no histórico
 */
public record Mudanca(
    String campo,
    @JsonInclude(JsonInclude.Include.NON_NULL) String item,
    @JsonInclude(JsonInclude.Include.NON_NULL) String nome,
    @JsonInclude(JsonInclude.Include.NON_NULL) Boolean trocado,
    Object de,
    Object para) {
  private static final String PARTE = "configuracoes.";
  private static final String CONTRATO = "contrato.";

  public static Mudanca de(String campo, Object de, Object para) {
    return new Mudanca(PARTE + campo, null, null, null, de, para);
  }

  public static Mudanca doItem(String campo, String item, boolean de, boolean para) {
    return new Mudanca(PARTE + campo, PARTE + item, null, null, de, para);
  }

  public static Mudanca chamada(String campo, String nome, Object de, Object para) {
    return new Mudanca(PARTE + campo, null, nome, null, de, para);
  }

  /**
   * @param modelo {@code null} no que vale para todos
   */
  static Mudanca doContrato(String campo, String modelo, Object de, Object para) {
    return new Mudanca(CONTRATO + campo, null, modelo, null, de, para);
  }

  static Mudanca trocadoNoContrato(String campo) {
    return new Mudanca(CONTRATO + campo, null, null, true, null, "");
  }

  static Mudanca trocado(String campo) {
    return new Mudanca(PARTE + campo, null, null, true, null, "");
  }

  boolean mudou() {
    return !Objects.equals(de, para);
  }

  String parte() {
    return item.substring(PARTE.length());
  }

  String chave() {
    return campo.substring(campo.indexOf('.') + 1);
  }
}
