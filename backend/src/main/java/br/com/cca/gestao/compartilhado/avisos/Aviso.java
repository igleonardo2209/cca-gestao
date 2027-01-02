package br.com.cca.gestao.compartilhado.avisos;

import java.util.List;
import java.util.Map;

/**
 * Uma notificação antes de ser entregue.
 *
 * @param texto código da frase; a tela monta no idioma da pessoa
 * @param rota o que o aviso abre; {@code null} quando não há o que abrir
 * @param chaves o que originou o aviso: impede repetir e permite dar baixa quando se resolve
 */
public record Aviso(
    Tipo tipo, String texto, Map<String, String> dados, String rota, List<String> chaves) {
  public enum Tipo {
    COMUNICADO,
    EVENTO,
    HORARIO,
    SUBSTITUICAO,
    ACADEMICO,
    PLANEJAMENTO,
    APROVACAO,
    REGISTRO,
    SOLICITACAO;

    /** Comunicado é para toda a equipe, e solicitação espera uma resposta: não dá para desligar. */
    public boolean opcional() {
      return this != COMUNICADO && this != SOLICITACAO;
    }
  }

  public Aviso(Tipo tipo, String texto, Map<String, String> dados, String rota, String... chaves) {
    this(tipo, texto, dados, rota, List.of(chaves));
  }
}
