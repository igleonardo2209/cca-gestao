package br.com.cca.gestao.configuracao.aplicacao;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Valores que a escola altera nas telas. Sem registro no banco, vale o padrão. */
@Service
public class Configuracoes {
  /**
   * @param senhaValidade em dias; 0 desliga a troca periódica
   * @param sessaoMinutos sem uso por este tempo, a pessoa precisa entrar de novo
   */
  public record Seguranca(
      int senhaMinimo, int senhaValidade, int senhasLembradas, int sessaoMinutos) {}

  /**
   * @param alertaOcupacao em %; a partir daqui a turma aparece como quase cheia
   * @param diasPlanejamento quantos dias à frente, contando hoje, uma aula sem plano vira aviso
   * @param alertaFrequencia em %; abaixo disto o aluno aparece em alerta
   */
  public record Regras(
      int mediaPadrao,
      int vagasPadrao,
      int alertaOcupacao,
      int alertaFrequencia,
      int diasPlanejamento) {}

  private final JdbcClient banco;
  private final JsonMapper json;

  Configuracoes(JdbcClient banco, JsonMapper json) {
    this.banco = banco;
    this.json = json;
  }

  /** Os limites valem mesmo que o banco tenha um valor fora deles. */
  public Seguranca seguranca() {
    JsonNode v = ler("seguranca");
    return new Seguranca(
        numero(v, "senhaMinimo", 12, 8, 64),
        numero(v, "senhaValidade", 90, 0, 365),
        numero(v, "senhasLembradas", 5, 0, 20),
        numero(v, "sessaoMinutos", 60, 10, 480));
  }

  public Regras regras() {
    JsonNode v = ler("regras");
    return new Regras(
        numero(v, "mediaPadrao", 60, 0, 100),
        numero(v, "vagasPadrao", 0, 0, 1000),
        numero(v, "alertaOcupacao", 80, 1, 100),
        numero(v, "alertaFrequencia", 70, 0, 100),
        numero(v, "diasPlanejamento", 7, 1, 14));
  }

  private JsonNode ler(String chave) {
    return banco
        .sql("SELECT valor::text FROM configuracao WHERE chave = ?")
        .param(chave)
        .query(String.class)
        .optional()
        .map(json::readTree)
        .orElseGet(json::createObjectNode);
  }

  private static int numero(JsonNode v, String campo, int padrao, int min, int max) {
    return Math.clamp(v.path(campo).asInt(padrao), min, max);
  }
}
