package br.com.cca.gestao.configuracao;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

class ConfiguracoesTest extends ComTurma {
  private static final String ROTA = "/api/configuracoes";
  private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 0, 0};

  private Cliente d;

  @BeforeEach
  void preparar() {
    d = como(Cargo.DIRECAO);
  }

  private JsonNode pagina() {
    return d.get(ROTA).corpo();
  }

  /** Envia a parte como está na tela, com alguns campos trocados. */
  private Resposta gravar(String secao, Object... campos) {
    ObjectNode v = (ObjectNode) pagina().path(secao);
    for (int i = 0; i < campos.length; i += 2)
      v.set((String) campos[i], Cliente.JSON.valueToTree(campos[i + 1]));
    return d.pedir("PUT", ROTA + "/" + secao, v);
  }

  private static String codigo(Resposta r) {
    return r.status() == 200 ? "aceitou" : r.codigo();
  }

  private static String imagem(String tipo, byte[] b) {
    return "data:image/" + tipo + ";base64," + Base64.getEncoder().encodeToString(b);
  }

  @Test
  void soADirecaoEntra() {
    for (Cargo c : List.of(Cargo.SECRETARIA, Cargo.COORDENACAO, Cargo.PROFESSOR, Cargo.PAINEL)) {
      Cliente x = como(c);
      assertThat(x.get(ROTA).status()).isEqualTo(403);
      for (String s : List.of("instituicao", "documentos", "regras", "seguranca", "contrato"))
        assertThat(x.pedir("PUT", ROTA + "/" + s, pagina().path(s)).status()).isEqualTo(403);
    }
    assertThat(contar("configuracao")).isZero();
    assertThat(d.pedir("PUT", ROTA + "/inventada", Map.of()).status()).isEqualTo(404);
  }

  /** O texto inicial é o mesmo arquivo que contrato.spec.ts confere com a tela. */
  @Test
  void aDirecaoMudaOTextoEAMensalidadeDoContrato() {
    ObjectNode c = (ObjectNode) pagina().path("contrato");
    assertThat(c.path("modelos").valueStream().map(m -> m.at("/condicoes/parcela").asInt()))
        .containsExactly(19990, 17990);
    assertThat(codigo(gravar("contrato", "texto", "Oi [Alunno] e [Outro]")))
        .isEqualTo("campo_desconhecido");
    assertThat(codigo(gravar("contrato", "quadro", " "))).isEqualTo("dados_invalidos");
    assertThat(codigo(gravar("contrato", "modelos", List.of()))).isEqualTo("dados_invalidos");
    assertThat(pagina().path("historico").path("contrato")).isEmpty();

    ((ObjectNode) c.at("/modelos/1/condicoes")).put("parcela", 18990);
    c.put("texto", "Olá, [Aluno]!");
    Resposta r = d.pedir("PUT", ROTA + "/contrato", c);
    assertThat(codigo(r)).isEqualTo("aceitou");
    assertThat(r.corpo().path("contrato")).isEqualTo(c);
    JsonNode h = r.corpo().path("historico").path("contrato").get(0).path("mudancas");
    assertThat(h).hasSize(2);
    assertThat(h.at("/0/campo").asString()).isEqualTo("contrato.texto");
    assertThat(h.at("/0/trocado").asBoolean()).isTrue();
    assertThat(h.at("/1/campo").asString()).isEqualTo("contrato.parcela");
    assertThat(h.at("/1/nome").asString()).startsWith("Contrato 2");
    assertThat(h.at("/1/de").asString()).isEqualTo("R$ 179,90");
    assertThat(h.at("/1/para").asString()).isEqualTo("R$ 189,90");
    // Uma coleção em dois modelos teria duas mensalidades.
    ((tools.jackson.databind.node.ArrayNode) c.at("/modelos/1/colecoes")).add(" interchange ");
    assertThat(codigo(d.pedir("PUT", ROTA + "/contrato", c))).isEqualTo("dados_invalidos");
    ((ObjectNode) c.at("/modelos/1/condicoes")).put("parcela", 0);
    assertThat(codigo(d.pedir("PUT", ROTA + "/contrato", c))).isEqualTo("dados_invalidos");
  }

  @Test
  void comecaComOsDadosDoContratoDaEscola() {
    JsonNode p = pagina();
    assertThat(p.path("instituicao").path("razaoSocial").asString())
        .isEqualTo("CCA IDIOMAS EIRELI");
    assertThat(p.path("instituicao").path("logo").isNull()).isTrue();
    assertThat(p.path("documentos").path("boletins").get(0).asString()).isEqualTo("contato");
    assertThat(p.path("regras").path("diasEventos").asInt()).isEqualTo(30);
    assertThat(p.path("seguranca").path("retencaoAnos").asInt()).isEqualTo(5);
    assertThat(p.path("idiomas")).hasSize(2);
    assertThat(p.path("historico").path("contrato").isArray()).isTrue();
  }

  @Test
  void gravaSoOQueMudouComQuemMudou() {
    assertThat(gravar("instituicao").status()).isEqualTo(200);
    assertThat(pagina().path("historico").path("instituicao")).isEmpty();
    var r =
        gravar(
            "instituicao",
            "cnpj",
            "11.222.333/0001-81",
            "telefone",
            "(61) 90000-0000",
            "email",
            " a@b.co ",
            "logo",
            imagem("png", PNG));
    assertThat(codigo(r)).isEqualTo("aceitou");
    assertThat(r.corpo().path("instituicao").path("cnpj").asString()).isEqualTo("11222333000181");
    assertThat(r.corpo().path("instituicao").path("email").asString()).isEqualTo("a@b.co");
    JsonNode h = r.corpo().path("historico").path("instituicao").get(0);
    assertThat(h.path("por").asString()).isEqualTo("direcao");
    assertThat(h.path("mudancas")).hasSize(4);
    assertThat(h.path("mudancas").get(0).toString())
        .isEqualTo(
            "{\"de\":\"27044500000181\",\"para\":\"11222333000181\",\"campo\":\"configuracoes.cnpj\"}");
    assertThat(h.path("mudancas").get(3).path("trocado").asBoolean()).isTrue();
    // A imagem não vai para o histórico nem para a auditoria.
    String auditoria =
        dono.sql("SELECT campos::text FROM auditoria WHERE registro_tipo = 'configuracao'")
            .query(String.class)
            .single();
    assertThat(auditoria).contains("cnpj").contains("\"oculto\": true");
    assertThat(auditoria + h).doesNotContain("base64");
  }

  @Test
  void asEscolhasDoPapelViramUmaLinhaSoNaAuditoria() {
    var r = gravar("documentos", "certificados", List.of("cnpj", "informacoes"));
    assertThat(r.corpo().path("historico").path("documentos").get(0).path("mudancas")).hasSize(5);
    var campos =
        Cliente.JSON.readTree(
            dono.sql("SELECT campos::text FROM auditoria WHERE registro_tipo = 'configuracao'")
                .query(String.class)
                .single());
    assertThat(campos).hasSize(1);
    assertThat(campos.get(0).path("campo").asString()).isEqualTo("certificados");
    assertThat(campos.get(0).path("de").asString())
        .isEqualTo("razaoSocial, endereco, contato, responsavel");
    assertThat(campos.get(0).path("para").asString()).isEqualTo("informacoes");
  }

  @Test
  void soOCepTambemFicaNoHistorico() {
    ObjectNode e = (ObjectNode) pagina().path("instituicao").path("endereco");
    e.put("cep", "73750-000");
    var r = gravar("instituicao", "endereco", e);
    assertThat(r.corpo().path("instituicao").path("endereco").path("cep").asString())
        .isEqualTo("73750000");
    assertThat(r.corpo().path("historico").path("instituicao").get(0).path("mudancas")).hasSize(1);
  }

  @Test
  void recusaDadosInvalidos() {
    for (Object[] x :
        new Object[][] {
          {"nomeFantasia", " "},
          {"cnpj", "123"},
          {"cnpj", "11222333000182"},
          {"cnpj", "00000000000000"},
          {"telefone", "123"},
          {"email", "sem-arroba"},
          {"informacoes", "a".repeat(1001)},
          {"responsavel", null},
          {"endereco", null}
        })
      assertThat(codigo(gravar("instituicao", x))).as(x[0].toString()).isEqualTo("dados_invalidos");
    // O CNPJ novo pode ter letras.
    assertThat(codigo(gravar("instituicao", "cnpj", "12.abc.345/01de-35"))).isEqualTo("aceitou");
    assertThat(codigo(gravar("documentos", "rodape", "a".repeat(301))))
        .isEqualTo("dados_invalidos");
    assertThat(codigo(gravar("documentos", "boletins", List.of("cnpj", "cnpj"))))
        .isEqualTo("dados_invalidos");
    assertThat(codigo(gravar("documentos", "boletins", List.of("senha"))))
        .isEqualTo("dados_invalidos");
  }

  @Test
  void aLogoPrecisaSerImagemDeVerdade() {
    byte[] grande = Arrays.copyOf(PNG, 600_000);
    for (String logo :
        List.of(
            "https://exemplo.com/x.png",
            "data:image/svg+xml;base64,AAAA",
            imagem("png", "<script>".getBytes()),
            imagem("jpeg", PNG),
            imagem("png", grande),
            "")) assertThat(codigo(gravar("instituicao", "logo", logo))).isEqualTo("logo_invalida");
    byte[] webp = "RIFF0000WEBPVP8 ".getBytes();
    byte[] jpeg = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0};
    assertThat(codigo(gravar("instituicao", "logo", imagem("webp", webp)))).isEqualTo("aceitou");
    assertThat(codigo(gravar("instituicao", "logo", imagem("jpeg", jpeg)))).isEqualTo("aceitou");
    assertThat(codigo(gravar("instituicao", "logo", null))).isEqualTo("aceitou");
  }

  @Test
  void osNumerosTemLimites() {
    for (Object n : Arrays.asList(0, 101, 7.5, "80", null))
      assertThat(codigo(gravar("regras", "alertaFrequencia", n))).isEqualTo("dados_invalidos");
    assertThat(codigo(gravar("seguranca", "senhaMinimo", 7))).isEqualTo("dados_invalidos");
    assertThat(codigo(gravar("seguranca", "sessaoMinutos", 9))).isEqualTo("dados_invalidos");
    assertThat(d.pedir("PUT", ROTA + "/regras", Map.of("mediaPadrao", 60)).status()).isEqualTo(400);
    assertThat(contar("configuracao")).isZero();
    var r = gravar("regras", "alertaFrequencia", 75, "vagasPadrao", 12, "inventado", 1);
    assertThat(r.corpo().path("historico").path("regras").get(0).path("mudancas")).hasSize(2);
    assertThat(r.corpo().path("regras").has("inventado")).isFalse();
    // Já vale para quem está conectado.
    assertThat(d.get("/api/sessao").corpo().path("parametros").path("vagasPadrao").asInt())
        .isEqualTo(12);
    assertThat(d.get("/api/frequencia").corpo().path("limite").asInt()).isEqualTo(75);
  }

  @Test
  void duasPessoasGravandoJuntasNaoPerdemOHistorico() throws Exception {
    List<Thread> l = new ArrayList<>();
    for (int i = 0; i < 6; i++) {
      Map<String, Object> v = new java.util.HashMap<>();
      pagina().path("regras").properties().forEach(e -> v.put(e.getKey(), e.getValue().asInt()));
      v.put("vagasPadrao", 10 + i);
      l.add(new Thread(() -> d.pedir("PUT", ROTA + "/regras", v)));
    }
    l.forEach(Thread::start);
    for (Thread t : l) t.join();
    JsonNode h = pagina().path("historico").path("regras");
    assertThat(h).hasSize(6);
    // Cada mudança parte de onde a anterior parou.
    for (int i = 0; i < 5; i++)
      assertThat(h.get(i).path("mudancas").get(0).path("de").asInt())
          .isEqualTo(h.get(i + 1).path("mudancas").get(0).path("para").asInt());
  }

  @Test
  void oHistoricoNaoSeApagaPelaAplicacao() {
    gravar("regras", "vagasPadrao", 12);
    for (String sql :
        List.of("DELETE FROM mudanca_configuracao", "UPDATE mudanca_configuracao SET por = 'x'"))
      org.assertj.core.api.Assertions.assertThatThrownBy(() -> app.sql(sql).update())
          .hasMessageContaining("permission denied");
  }

  // ---------- idiomas

  private static Map<String, Object> idioma(String nome, boolean ativo, String... niveis) {
    return Map.of("nome", nome, "ativo", ativo, "niveis", List.of(niveis));
  }

  private String idiomas(Object... l) {
    return codigo(d.pedir("PUT", ROTA + "/idiomas", l));
  }

  private static final String[] TODOS = {"A1", "A2", "B1", "B2", "C1", "C2"};

  @Test
  void idiomaENivelEmUsoNaoSaem() {
    var ingles = idioma("Inglês", true, TODOS);
    var espanhol = idioma("Espanhol", true, TODOS);
    assertThat(idiomas(ingles)).isEqualTo("idioma_em_uso");
    assertThat(idiomas(idioma("Inglês", false, TODOS), espanhol)).isEqualTo("idioma_em_uso");
    assertThat(idiomas(idioma("Inglês", true, "C2"), espanhol)).isEqualTo("nivel_em_uso");
    assertThat(idiomas(ingles, espanhol, idioma("ingles", true, "A1")))
        .isEqualTo("dados_invalidos");
    assertThat(idiomas(ingles, espanhol, idioma("Francês", true))).isEqualTo("dados_invalidos");
    assertThat(idiomas(ingles, espanhol, idioma("Francês", true, "A1", "a1")))
        .isEqualTo("dados_invalidos");
    assertThat(idiomas()).isEqualTo("dados_invalidos");
    assertThat(contar("idioma")).isEqualTo(2);
    assertThat(contar("mudanca_configuracao")).isZero();
  }

  @Test
  void idiomaNovoEntraDesligaESai() {
    var ingles = idioma("Inglês", true, TODOS);
    var espanhol = idioma("Espanhol", true, TODOS);
    assertThat(idiomas(ingles, idioma(" Francês ", true, "A1"), espanhol)).isEqualTo("aceitou");
    var l = d.get("/api/idiomas").corpo();
    assertThat(l).hasSize(3);
    assertThat(l.get(1).path("nome").asString()).isEqualTo("Francês");
    assertThat(idiomas(ingles, espanhol, idioma("Francês", false, "A1"))).isEqualTo("aceitou");
    assertThat(d.get("/api/idiomas").corpo()).hasSize(2);
    assertThat(pagina().path("idiomas")).hasSize(3);
    // Quem já dá o idioma impede que ele seja apagado.
    dono.sql("UPDATE colaborador SET idiomas = '{Francês}' WHERE id = ?")
        .param(ids.get(Cargo.PROFESSOR))
        .update();
    assertThat(idiomas(ingles, espanhol)).isEqualTo("idioma_em_uso");
    dono.sql("UPDATE colaborador SET idiomas = '{}'").update();
    assertThat(idiomas(ingles, espanhol)).isEqualTo("aceitou");
    assertThat(pagina().path("historico").path("idiomas")).hasSize(3);
    assertThat(contar("auditoria WHERE registro_tipo = 'idioma' AND acao = 'EXCLUIU'"))
        .isEqualTo(1);
  }

  @Test
  void nivelDeUmTesteDeNivelamentoNaoSai() {
    long turma = turma("Um", ids.get(Cargo.PROFESSOR), "08:00", "09:00");
    long ana = aluno("Ana", turma);
    dono.sql(
            """
            INSERT INTO nivelamento (aluno_id, ordem, idioma_id, data, nivel, resultado, aplicado_por,
              observacao) VALUES (?, 0, 1, '2026-01-01', 'C2', '', '', '')
            """)
        .param(ana)
        .update();
    assertThat(
            idiomas(
                idioma("Inglês", true, "A1", "A2", "B1", "B2", "C1"),
                idioma("Espanhol", true, TODOS)))
        .isEqualTo("nivel_em_uso");
  }

  @Test
  void idiomaDeTurmaAtivaNaoDesliga() {
    turma("Um", ids.get(Cargo.PROFESSOR), "08:00", "09:00");
    List<Long> livros =
        dono.sql(
                "UPDATE livro SET disponivel = false WHERE idioma_id = 1 AND disponivel RETURNING"
                    + " id")
            .query(Long.class)
            .list();
    try {
      assertThat(idiomas(idioma("Inglês", false, TODOS), idioma("Espanhol", true, TODOS)))
          .isEqualTo("idioma_em_uso");
      dono.sql("UPDATE turma SET situacao = 'ENCERRADA'").update();
      assertThat(idiomas(idioma("Inglês", false, TODOS), idioma("Espanhol", true, TODOS)))
          .isEqualTo("aceitou");
    } finally {
      dono.sql("UPDATE livro SET disponivel = true WHERE id IN (:ids)")
          .param("ids", livros)
          .update();
    }
  }
}
