package br.com.cca.gestao.compartilhado.auditoria;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * @param oculto {@code true} quando mudou mas o conteúdo não fica guardado
 */
public record CampoAuditado(
    String campo,
    Object de,
    Object para,
    @JsonInclude(JsonInclude.Include.NON_NULL) Boolean oculto) {}
