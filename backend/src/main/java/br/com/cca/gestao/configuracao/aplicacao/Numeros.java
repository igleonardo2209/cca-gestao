package br.com.cca.gestao.configuracao.aplicacao;

import br.com.cca.gestao.compartilhado.erro.Falha;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import tools.jackson.databind.JsonNode;

/** Números que a escola altera sem mexer no código, com os limites de cada um. */
enum Numeros {
  REGRAS(
      new Numero("alertaFrequencia", 70, 1, 100),
      new Numero("alertaOcupacao", 80, 1, 100),
      new Numero("mediaPadrao", 60, 1, 100),
      new Numero("vagasPadrao", 0, 0, 100),
      new Numero("diasPlanejamento", 7, 1, 14),
      new Numero("diasEventos", 30, 1, 90)),
  SEGURANCA(
      new Numero("senhaMinimo", 12, 8, 64),
      new Numero("senhaValidade", 90, 0, 365),
      new Numero("senhasLembradas", 5, 0, 20),
      new Numero("sessaoMinutos", 60, 10, 480),
      new Numero("retencaoAnos", 5, 1, 30));

  private record Numero(String nome, int padrao, int min, int max) {}

  private final List<Numero> campos;

  Numeros(Numero... campos) {
    this.campos = List.of(campos);
  }

  String chave() {
    return name().toLowerCase(java.util.Locale.ROOT);
  }

  /** Os limites valem mesmo que o banco tenha um valor fora deles. */
  Map<String, Integer> ler(JsonNode v) {
    Map<String, Integer> m = new LinkedHashMap<>();
    for (Numero n : campos) m.put(n.nome, Math.clamp(v.path(n.nome).asInt(n.padrao), n.min, n.max));
    return m;
  }

  /** Exige todos, inteiros e dentro dos limites. O que sobrar no envio é ignorado. */
  Map<String, Integer> conferir(Map<String, Object> enviado) {
    Map<String, Integer> m = new LinkedHashMap<>();
    for (Numero n : campos) {
      Falha.exigir(enviado.get(n.nome) instanceof Integer v && v >= n.min && v <= n.max);
      m.put(n.nome, (Integer) enviado.get(n.nome));
    }
    return m;
  }

  static List<Mudanca> comparar(Map<String, Integer> de, Map<String, Integer> para) {
    List<Mudanca> l = new ArrayList<>();
    para.forEach((campo, v) -> l.add(Mudanca.de(campo, de.get(campo), v)));
    return l;
  }
}
