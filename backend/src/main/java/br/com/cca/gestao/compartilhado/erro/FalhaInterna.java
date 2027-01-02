package br.com.cca.gestao.compartilhado.erro;

/**
 * Algo quebrou por dentro. Quem trata a falha publica; o módulo de monitoramento guarda e explica.
 *
 * @param onde a rota sem os números, ou a rotina; nunca o endereço que a pessoa abriu
 * @param pedido o número que também está no registro do servidor
 */
public record FalhaInterna(Throwable erro, String onde, String pedido) {}
