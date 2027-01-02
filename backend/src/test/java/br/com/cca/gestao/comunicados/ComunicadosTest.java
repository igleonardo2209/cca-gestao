package br.com.cca.gestao.comunicados;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.valor.Datas;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class ComunicadosTest extends ComServidor {
  private static final String ROTA = "/api/comunicados";
  private static final LocalDate HOJE = Datas.hoje();

  private Cliente s;
  private Cliente p;
  private Cliente d;

  @BeforeEach
  void preparar() {
    s = como(Cargo.SECRETARIA);
    p = como(Cargo.PROFESSOR);
    d = como(Cargo.DIRECAO);
  }

  private static Map<String, Object> dados(Object... campos) {
    Map<String, Object> c = new HashMap<>();
    c.put("titulo", " Reunião ");
    c.put("conteudo", "Sexta, às 18h.");
    c.put("publicacao", HOJE.toString());
    c.put("prioridade", "NORMAL");
    c.put("anexoIds", List.of());
    for (int i = 0; i < campos.length; i += 2) c.put((String) campos[i], campos[i + 1]);
    return c;
  }

  private long criar(Object... campos) {
    Resposta r = s.pedir("POST", ROTA, dados(campos));
    assertThat(r.status()).as(r.corpo().toString()).isEqualTo(200);
    return r.corpo().path("id").asLong();
  }

  private static String rota(long id) {
    return ROTA + "/" + id;
  }

  private static JsonNode resumo(Cliente quem, long id) {
    for (JsonNode c : quem.get(ROTA).corpo()) if (c.path("id").asLong() == id) return c;
    return null;
  }

  private static Resposta ler(Cliente quem, long id) {
    return quem.pedir("POST", rota(id) + "/leitura", null);
  }

  /** Os avisos deste comunicado no sino da pessoa. */
  private static List<JsonNode> avisos(Cliente quem, long id) {
    return quem.get("/api/notificacoes")
        .corpo()
        .path("itens")
        .valueStream()
        .filter(n -> n.path("rota").asString().equals("/comunicados/" + id))
        .toList();
  }

  @Test
  void agendadoSoApareceParaQuemPublicaAteChegarODia() {
    long id = criar("publicacao", HOJE.plusDays(2).toString());
    assertThat(s.get(rota(id)).corpo().path("agendado").asBoolean()).isTrue();
    assertThat(resumo(s, id)).isNotNull();
    assertThat(resumo(p, id)).isNull();
    assertThat(p.get(rota(id)).status()).isEqualTo(404);
    assertThat(ler(p, id).status()).isEqualTo(404);
    assertThat(ler(d, id).codigo()).isEqualTo("conflito");
    assertThat(avisos(p, id)).isEmpty();
    assertThat(d.get(rota(id)).corpo().path("leituras").isNull()).isTrue();
    dono.sql("UPDATE comunicado SET publicacao = ?").param(HOJE).update();
    assertThat(resumo(p, id).path("agendado").asBoolean()).isFalse();
    assertThat(avisos(p, id)).hasSize(1);
  }

  @Test
  void soDirecaoESecretariaPublicamESoADirecaoVeQuemLeu() {
    long id = criar();
    assertThat(s.get(rota(id)).corpo().path("leituras").isNull()).isTrue();
    for (Cargo cargo : List.of(Cargo.COORDENACAO, Cargo.PROFESSOR)) {
      Cliente x = como(cargo);
      assertThat(x.pedir("POST", ROTA, dados()).status()).isEqualTo(403);
      assertThat(x.pedir("PUT", rota(id), dados()).status()).isEqualTo(403);
      assertThat(x.pedir("DELETE", rota(id), null).status()).isEqualTo(403);
      assertThat(x.get(rota(id)).corpo().path("leituras").isNull()).isTrue();
      assertThat(resumo(x, id).path("confirmacoes").isNull()).isTrue();
    }
    Cliente tv = como(Cargo.PAINEL);
    assertThat(tv.get(ROTA).status()).isEqualTo(403);
    assertThat(tv.get(rota(id)).status()).isEqualTo(403);
    // Nem quem escreveu nem a TV entram na lista.
    var cargos =
        d.get(rota(id))
            .corpo()
            .path("leituras")
            .valueStream()
            .map(l -> l.path("cargo").asString())
            .toList();
    assertThat(cargos)
        .containsExactlyInAnyOrder("DIRECAO", "COORDENACAO", "COORDENACAO_PROFESSOR", "PROFESSOR");
  }

  @Test
  void confirmaUmaVezEDeNovoSoSeOTextoMudar() {
    long id = criar();
    assertThat(ler(s, id).codigo()).isEqualTo("conflito");
    assertThat(avisos(p, id).getFirst().path("lida").asBoolean()).isFalse();
    String em = ler(p, id).corpo().path("lidoEm").asString();
    assertThat(em).isNotEmpty();
    assertThat(avisos(p, id).getFirst().path("lida").asBoolean()).isTrue();
    assertThat(ler(p, id).corpo().path("lidoEm").asString()).isEqualTo(em);

    var c = d.pedir("PUT", rota(id), dados("conteudo", "Outro")).corpo();
    assertThat(c.path("edicao").path("por").asString()).isEqualTo("direcao");
    assertThat(resumo(p, id).path("mudou").asBoolean()).isTrue();
    assertThat(resumo(d, id).path("confirmacoes").toString())
        .isEqualTo("{\"lidas\":0,\"total\":4}");
    ler(p, id);
    assertThat(resumo(p, id).path("mudou").asBoolean()).isFalse();
    assertThat(resumo(d, id).path("confirmacoes").toString())
        .isEqualTo("{\"lidas\":1,\"total\":4}");
    assertThat(contar("comunicado_leitura")).isEqualTo(1);
    // Lido não volta a ser avisado.
    assertThat(avisos(p, id)).hasSize(1);
  }

  @Test
  void quemPerdeuOAcessoSemLerNaoFicaPendente() {
    long id = criar();
    ler(p, id);
    dono.sql("UPDATE usuario SET ativo = false WHERE cargo IN ('PROFESSOR','COORDENACAO')")
        .update();
    assertThat(resumo(d, id).path("confirmacoes").toString())
        .isEqualTo("{\"lidas\":1,\"total\":3}");
  }

  @Test
  void aListaTrazOComecoDoTexto() {
    long id = criar("conteudo", "Primeira linha.\n" + "palavra ".repeat(40));
    String trecho = resumo(p, id).path("trecho").asString();
    assertThat(trecho)
        .matches("Primeira linha\\. palavra .*palavra…")
        .hasSizeLessThanOrEqualTo(161);
    long curto = criar("conteudo", " Só  isto ");
    assertThat(resumo(p, curto).path("trecho").asString()).isEqualTo("Só isto");
    // Do mais novo para o mais antigo.
    assertThat(p.get(ROTA).corpo().get(0).path("id").asLong()).isEqualTo(curto);
  }

  @Test
  void recusaErradoENaoMudaADataDoQueJaSaiu() {
    for (Object[] ruim :
        new Object[][] {
          {"titulo", " "},
          {"titulo", "x".repeat(121)},
          {"conteudo", ""},
          {"conteudo", "x".repeat(5001)},
          {"publicacao", HOJE.minusDays(1).toString()},
          {"publicacao", "2027-02-31"},
          {"publicacao", ""},
          {"prioridade", "X"},
          {"anexoIds", List.of(99)},
        }) assertThat(s.pedir("POST", ROTA, dados(ruim)).status()).as(ruim[0] + "").isEqualTo(400);
    assertThat(contar("comunicado")).isZero();
    long id = criar();
    String depois = HOJE.plusDays(9).toString();
    assertThat(s.pedir("PUT", rota(id), dados("publicacao", depois)).status()).isEqualTo(400);
    long agendado = criar("publicacao", HOJE.plusDays(5).toString());
    var m = s.pedir("PUT", rota(agendado), dados("publicacao", depois)).corpo();
    assertThat(m.path("publicacao").asString()).isEqualTo(depois);
    assertThat(m.path("edicao").isNull()).isTrue();
  }

  @Test
  void excluirTiraDasTelasEDosAvisosMasORegistroFica() {
    long id = criar("prioridade", "URGENTE");
    assertThat(avisos(p, id).getFirst().path("texto").asString()).isEqualTo("COMUNICADO_URGENTE");
    ler(p, id);
    assertThat(s.pedir("DELETE", rota(id), null).status()).isEqualTo(200);
    assertThat(avisos(p, id)).isEmpty();
    assertThat(resumo(p, id)).isNull();
    assertThat(s.get(rota(id)).status()).isEqualTo(404);
    assertThat(contar("comunicado WHERE excluido_por = 'secretaria'")).isEqualTo(1);
    var acoes =
        dono.sql("SELECT acao FROM auditoria WHERE modulo = 'comunicados' ORDER BY id")
            .query(String.class)
            .list();
    assertThat(acoes).startsWith("CRIOU").endsWith("EXCLUIU").containsOnlyOnce("EXCLUIU");
  }
}
