package br.com.cca.gestao.configuracao.aplicacao;

import br.com.cca.gestao.configuracao.infra.ConfiguracaoNoBanco;
import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.JsonNodeFactory;

/** Valores que a escola altera nas telas. Sem registro no banco, vale o padrão. */
@Service
public class Configuracoes {
  /**
   * @param senhaValidade em dias; 0 desliga a troca periódica
   * @param sessaoMinutos sem uso por este tempo, a pessoa precisa entrar de novo
   * @param retencaoAnos depois deste tempo parado, o cadastro aparece para a direção decidir
   */
  public record Seguranca(
      int senhaMinimo,
      int senhaValidade,
      int senhasLembradas,
      int sessaoMinutos,
      int retencaoAnos) {}

  /**
   * @param alertaOcupacao em %; a partir daqui a turma aparece como quase cheia
   * @param diasPlanejamento quantos dias à frente, contando hoje, uma aula sem plano vira aviso
   * @param diasEventos até quantos dias à frente o dashboard mostra eventos
   * @param alertaFrequencia em %; abaixo disto o aluno aparece em alerta
   */
  public record Regras(
      int mediaPadrao,
      int vagasPadrao,
      int alertaOcupacao,
      int alertaFrequencia,
      int diasPlanejamento,
      int diasEventos) {}

  /** Cada papel mostra os dados que a escola escolheu para ele. */
  public enum Uso {
    BOLETINS,
    CERTIFICADOS
  }

  private final ConfiguracaoNoBanco banco;

  /** O contrato que a escola enviou, sem mudar as cláusulas. A tela confere o mesmo arquivo. */
  private final ContratoDaEscola contratoInicial;

  Configuracoes(ConfiguracaoNoBanco banco, JsonMapper json) throws IOException {
    this.banco = banco;
    try (InputStream i = getClass().getResourceAsStream("/contrato-inicial.json")) {
      this.contratoInicial = json.readValue(i, ContratoDaEscola.class);
    }
  }

  public Seguranca seguranca() {
    Map<String, Integer> v = numeros(Numeros.SEGURANCA);
    return new Seguranca(
        v.get("senhaMinimo"),
        v.get("senhaValidade"),
        v.get("senhasLembradas"),
        v.get("sessaoMinutos"),
        v.get("retencaoAnos"));
  }

  public Regras regras() {
    Map<String, Integer> v = numeros(Numeros.REGRAS);
    return new Regras(
        v.get("mediaPadrao"),
        v.get("vagasPadrao"),
        v.get("alertaOcupacao"),
        v.get("alertaFrequencia"),
        v.get("diasPlanejamento"),
        v.get("diasEventos"));
  }

  Map<String, Integer> numeros(Numeros quais) {
    return quais.ler(banco.ler(quais.chave()).orElseGet(JsonNodeFactory.instance::objectNode));
  }

  public Instituicao instituicao() {
    return banco.ler("instituicao", Instituicao.class).orElse(Instituicao.INICIAL);
  }

  public ContratoDaEscola contrato() {
    return banco.ler("contrato", ContratoDaEscola.class).orElse(contratoInicial);
  }

  Impressos impressos() {
    return banco.ler("documentos", Impressos.class).orElse(Impressos.INICIAL);
  }

  public Papel papel(Uso uso) {
    Impressos d = impressos();
    return Papel.montar(instituicao(), d, uso == Uso.BOLETINS ? d.boletins() : d.certificados());
  }
}
