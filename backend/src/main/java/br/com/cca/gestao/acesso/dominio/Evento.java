package br.com.cca.gestao.acesso.dominio;

/** O que se registra de cada entrada, saída ou recusa. */
public enum Evento {
  ENTROU,
  SAIU,
  SENHA_ERRADA,
  CODIGO_ERRADO,
  CONTA_INEXISTENTE,
  CONTA_BLOQUEADA,
  EXPIROU,
  SESSAO_ENCERRADA,
  NEGADO,
  DOIS_FATORES_LIGADO,
  DOIS_FATORES_DESLIGADO
}
