package br.com.cca.gestao.catalogo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;
import tools.jackson.databind.JsonNode;

class LivrosTest extends ComServidor {
  private static final String ROTA = "/api/livros";

  private static Map<String, Object> criterio(String nome, Object pontos, Object minimo) {
    Map<String, Object> c = new HashMap<>();
    c.put("nome", nome);
    c.put("pontos", pontos);
    c.put("minimo", minimo);
    return c;
  }

  private static Map<String, Object> valor(Object pontos, Object minimo) {
    Map<String, Object> v = new HashMap<>();
    v.put("pontos", pontos);
    v.put("minimo", minimo);
    return v;
  }

  private static Map<String, Object> regras(List<Map<String, Object>> criterios) {
    Map<String, Object> a = new HashMap<>();
    a.put("unidades", 4);
    a.put("unidadesPorProva", 2);
    a.put("mediaMinima", 60);
    a.put("criterios", criterios);
    return a;
  }

  private static Map<String, Object> livro(String nome, boolean ativar) {
    Map<String, Object> l = new HashMap<>();
    l.put("nome", nome);
    l.put("colecao", "Teste");
    l.put("idioma", "Inglês");
    l.put("nivel", "A1");
    l.put("publico", "GERAL");
    l.put("editora", "");
    l.put("descricao", "");
    l.put("disponivel", true);
    l.put("avaliacao", regras(List.of(criterio("Prova", 60, 30), criterio("Workbook", 40, null))));
    l.put("ativar", ativar);
    return l;
  }

  private static Cliente.Resposta criar(Cliente c, Map<String, Object> l) {
    return c.pedir("POST", ROTA, l);
  }

  @Test
  void osLivrosDaEscolaSaoOsMesmosDasTelas() throws Exception {
    JsonNode telas =
        Cliente.JSON.readTree(Files.readString(Path.of("src/test/resources/livros-das-telas.json")));
    Cliente c = como(Cargo.PROFESSOR);
    assertThat(c.get("/api/idiomas").corpo().toString())
        .isEqualTo(
            "[{\"nome\":\"Inglês\",\"niveis\":[\"A1\",\"A2\",\"B1\",\"B2\",\"C1\",\"C2\"],\"ativo\":true},"
                + "{\"nome\":\"Espanhol\",\"niveis\":[\"A1\",\"A2\",\"B1\",\"B2\",\"C1\",\"C2\"],\"ativo\":true}]");
    JsonNode servidor = c.get(ROTA).corpo();
    assertThat(servidor).hasSize(22);
    for (JsonNode t : telas.path("livros")) {
      JsonNode s =
          servidor.valueStream()
              .filter(x -> x.path("id").asLong() == t.path("id").asLong())
              .findFirst()
              .orElseThrow();
      assertThat(c.get(ROTA + "/" + t.path("id").asLong()).corpo()).isEqualTo(s);
      for (String campo :
          List.of("nome", "colecao", "idioma", "nivel", "publico", "proximoId", "disponivel"))
        assertThat(s.path(campo).asString(null))
            .as(t.path("nome") + " " + campo)
            .isEqualTo(t.path(campo).asString(null));
      assertThat(valores(s.path("ativo")))
          .as(t.path("nome").asString())
          .isEqualTo(valores(t.path("ativo")));
    }
  }

  /** Números como números: 60 e 60.0 são iguais. */
  private static List<Object> valores(JsonNode a) {
    List<Object> l = new ArrayList<>();
    for (String campo : List.of("versao", "unidades", "unidadesPorProva", "mediaMinima"))
      l.add(a.path(campo).asDouble(-1));
    for (JsonNode c : a.path("criterios")) {
      l.add(c.path("nome").asString());
      l.add(c.path("tarefas").asBoolean(false));
      l.add(c.path("livre").asBoolean(false));
      l.add(c.path("pontos").asDouble(-1));
      l.add(c.path("minimo").asDouble(-1));
    }
    for (JsonNode p : a.path("porProva"))
      for (JsonNode v : p) l.add(v.path("pontos").asDouble(-1) + "/" + v.path("minimo").asDouble(-1));
    return l;
  }

  @Test
  void mudarAAvaliacaoCriaOutraVersaoEORascunhoNaoValeAinda() {
    Cliente c = como(Cargo.DIRECAO);
    JsonNode novo = criar(c, livro(" Novo ", true)).corpo();
    assertThat(novo.path("nome").asString()).isEqualTo("Novo");
    assertThat(novo.path("ativo").path("versao").asInt()).isEqualTo(1);
    String rota = ROTA + "/" + novo.path("id").asLong();

    // Gravar sem mudar nada não cria versão.
    assertThat(c.pedir("PUT", rota, livro("Novo", true)).corpo()).isEqualTo(novo);

    Map<String, Object> outro = livro("Novo", false);
    outro.put(
        "avaliacao", regras(List.of(criterio("Prova", 50.5, null), criterio("Oral", 20, null))));
    JsonNode r = c.pedir("PUT", rota, outro).corpo();
    assertThat(r.path("ativo")).isEqualTo(novo.path("ativo"));
    assertThat(r.path("rascunho").path("versao").asInt()).isEqualTo(2);
    outro.put("ativar", true);
    var falha = c.pedir("PUT", rota, outro);
    assertThat(falha.codigo()).isEqualTo("total_diferente_100");
    assertThat(falha.corpo().toString()).contains("70.5");
    assertThat(c.pedir("DELETE", rota + "/rascunho", null).corpo().path("rascunho").isNull())
        .isTrue();

    outro.put(
        "avaliacao", regras(List.of(criterio("Prova", 50.5, null), criterio("Oral", 49.5, null))));
    r = c.pedir("PUT", rota, outro).corpo();
    assertThat(r.path("ativo").path("versao").asInt()).isEqualTo(2);
    assertThat(r.path("rascunho").isNull()).isTrue();
    assertThat(contar("esquema_avaliacao WHERE situacao = 'SUBSTITUIDO' AND id > 20")).isEqualTo(1);
    assertThat(contar("auditoria WHERE modulo = 'materiais' AND acao = 'ALTEROU'")).isEqualTo(3);
  }

  @Test
  void valoresDeCadaProvaECriterioLivre() {
    Cliente c = como(Cargo.DIRECAO);
    Map<String, Object> l = livro("Por prova", true);
    Map<String, Object> livre = criterio("Participação", 0, null);
    livre.put("livre", true);
    Map<String, Object> a = regras(List.of(criterio("Prova", 0, null), livre));
    a.put(
        "porProva",
        List.of(
            List.of(valor(58, 23.2), valor(null, null)),
            List.of(valor(67, 26.8), valor(null, null))));
    l.put("avaliacao", a);
    JsonNode r = criar(c, l).corpo();
    assertThat(r.path("ativo").path("porProva").get(1).get(0).path("minimo").asDouble())
        .isEqualTo(26.8);
    assertThat(r.path("ativo").path("criterios").get(1).path("livre").asBoolean()).isTrue();

    l.put("nome", "Outro");
    a.put("porProva", List.of(List.of(valor(58, null), valor(null, null))));
    assertThat(criar(c, l).status()).as("falta uma prova").isEqualTo(400);
    a.put(
        "porProva",
        List.of(
            List.of(valor(100, null), valor(null, null)),
            List.of(valor(67, null), valor(null, null))));
    assertThat(criar(c, l).codigo()).as("não sobra o que dividir").isEqualTo("total_diferente_100");
    a.put(
        "porProva",
        List.of(
            List.of(valor(58, null), valor(10, null)), List.of(valor(67, null), valor(null, null))));
    assertThat(criar(c, l).status()).as("o livre é do professor").isEqualTo(400);
  }

  @Test
  void recusaOQueNaoFazSentido() {
    Cliente c = como(Cargo.DIRECAO);
    Map<String, Map<String, Object>> trocas = new HashMap<>();
    trocas.put("nome", Map.of("nome", "  "));
    trocas.put("idioma", Map.of("idioma", "Francês"));
    trocas.put("nivel", Map.of("nivel", "Z9"));
    trocas.put("paginas", Map.of("paginas", 0));
    trocas.put("proximo de outro idioma", Map.of("proximoId", 9));
    trocas.put("proximo inexistente", Map.of("proximoId", 999_999));
    trocas.put("criterios", Map.of("avaliacao", regras(List.of(criterio("A", 50, 60)))));
    trocas.put(
        "criterio repetido",
        Map.of("avaliacao", regras(List.of(criterio("A", 50, null), criterio(" a ", 50, null)))));
    trocas.put("pontos demais", Map.of("avaliacao", regras(List.of(criterio("A", 100.5, null)))));
    trocas.put("casas demais", Map.of("avaliacao", regras(List.of(criterio("A", 33.333, null)))));
    trocas.forEach(
        (nome, troca) -> {
          Map<String, Object> l = livro("Errado", false);
          l.putAll(troca);
          assertThat(criar(c, l).status()).as(nome).isEqualTo(400);
        });
    Map<String, Object> semUnidades = livro("Errado", true);
    Map<String, Object> a = regras(List.of(criterio("A", 100, null)));
    a.put("unidades", null);
    a.put("unidadesPorProva", null);
    semUnidades.put("avaliacao", a);
    assertThat(criar(c, semUnidades).codigo()).isEqualTo("sem_unidades");
    assertThat(criar(c, livro("PASSAGES 1", false)).codigo()).isEqualTo("nome_repetido");
    assertThat(contar("livro")).isEqualTo(22);
  }

  @Test
  void aSequenciaNaoDaVolta() {
    Cliente c = como(Cargo.DIRECAO);
    long um = criar(c, livro("Um", true)).corpo().path("id").asLong();
    Map<String, Object> dois = livro("Dois", true);
    dois.put("proximoId", um);
    long idDois = criar(c, dois).corpo().path("id").asLong();
    Map<String, Object> l = livro("Um", true);
    l.put("proximoId", idDois);
    assertThat(c.pedir("PUT", ROTA + "/" + um, l).codigo()).isEqualTo("sequencia_circular");
    l.put("proximoId", um);
    assertThat(c.pedir("PUT", ROTA + "/" + um, l).codigo()).isEqualTo("sequencia_circular");
    l.put("proximoId", null);
    l.put("idioma", "Espanhol");
    assertThat(c.pedir("PUT", ROTA + "/" + um, l).status()).isEqualTo(400);
  }

  @Test
  void quemSoVeNaoGravaEATvNaoVe() {
    Cliente p = como(Cargo.PROFESSOR);
    assertThat(p.get(ROTA + "/1").status()).isEqualTo(200);
    assertThat(p.get(ROTA + "/999999").status()).isEqualTo(404);
    assertThat(criar(p, livro("Do professor", false)).status()).isEqualTo(403);
    assertThat(p.pedir("PUT", ROTA + "/1", livro("x", false)).status()).isEqualTo(403);
    assertThat(p.pedir("DELETE", ROTA + "/1/rascunho", null).status()).isEqualTo(403);
    Cliente tv = como(Cargo.PAINEL);
    assertThat(tv.get(ROTA).status()).isEqualTo(403);
    assertThat(tv.get("/api/idiomas").status()).isEqualTo(403);
    assertThat(navegador().get(ROTA).status()).isEqualTo(401);
  }

  @Test
  void oBancoRecusaProvaQueNaoSoma100() {
    assertThatThrownBy(
            () -> app.sql("UPDATE criterio SET pontos = 24 WHERE esquema_id = 1 AND ordem = 1").update())
        .isInstanceOf(DataAccessException.class);
    assertThatThrownBy(
            () ->
                app.sql("UPDATE criterio_prova SET pontos = 21 WHERE prova = 2 AND criterio = 1")
                    .update())
        .isInstanceOf(DataAccessException.class);
  }
}
