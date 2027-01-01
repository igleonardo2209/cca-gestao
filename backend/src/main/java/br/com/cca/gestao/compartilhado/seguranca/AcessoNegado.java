package br.com.cca.gestao.compartilhado.seguranca;

/** Alguém tentou o que o cargo não permite. O módulo de acesso registra e, na repetição, alerta. */
public record AcessoNegado(UsuarioAtual quem, String rota) {}
