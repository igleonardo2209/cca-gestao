package br.com.cca.gestao.paineis;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class PaineisTest extends ComTurma {
  private static final String ROTA = "/api/tv";

  private long daniel;
  private long turma;
  private long ana;
  private long beto;
  private Cliente tv;
  private Cliente s;

  @BeforeEach
  void preparar() {
    daniel = ids.get(Cargo.PROFESSOR);
    turma = turma("Canadá", daniel, "08:00", "09:00");
    ana = aluno("Ana de Souza Reis", turma);
    beto = aluno("Beto Lima", turma);
    nascer("aluno", ana, LocalDate.of(2012, HOJE.getMonthValue(), 1));
    nascer("aluno", beto, HOJE.plusMonths(1).withDayOfMonth(1).minusYears(12));
    tv = como(Cargo.PAINEL);
    s = como(Cargo.SECRETARIA);
  }

  private void nascer(String tabela, long id, LocalDate dia) {
    dono.sql("UPDATE " + tabela + " SET nascimento = ? WHERE id = ?").params(dia, id).update();
  }

  private JsonNode tela() {
    Resposta r = tv.get(ROTA);
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    return r.corpo();
  }

  private static List<String> textos(JsonNode lista, String campo) {
    return lista.valueStream().map(x -> x.path(campo).asString()).toList();
  }

  private JsonNode pessoa(String nome) {
    return tela()
        .path("aniversariantes")
        .valueStream()
        .filter(x -> x.path("nome").asString().equals(nome))
        .findFirst()
        .orElseThrow();
  }

  private static Map<String, Object> aviso(String texto, LocalDate inicio, Object fim) {
    Map<String, Object> d = new HashMap<>();
    d.put("texto", texto);
    d.put("inicio", inicio.toString());
    d.put("fim", fim.toString());
    return d;
  }

  private static Map<String, Object> ajustes(Object segundos) {
    return Map.of(
        "aniversariantes", true,
        "avisos", false,
        "champions", true,
        "eventos", true,
        "idade", false,
        "segundos", segundos);
  }

  private static String falha(Resposta r) {
    return r.status() == 200 ? "aceitou" : r.codigo();
  }

  private void porFoto(String de, long id) {
    try (var b = new ByteArrayOutputStream()) {
      ImageIO.write(new BufferedImage(320, 320, BufferedImage.TYPE_INT_RGB), "jpeg", b);
      String imagem =
          "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(b.toByteArray());
      Resposta r =
          como(Cargo.DIRECAO).pedir("PUT", "/api/fotos/" + de + "/" + id, Map.of("imagem", imagem));
      assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    } catch (IOException e) {
      throw new IllegalStateException(e);
    }
  }

  @Test
  void aContaDaTvSoVeATela() {
    assertThat(tela().path("hoje").asString()).isEqualTo(HOJE.toString());
    for (String x : List.of("/controle", "/avisos"))
      assertThat(falha(tv.get(ROTA + x))).as(x).isNotEqualTo("aceitou");
    assertThat(falha(tv.pedir("PUT", ROTA + "/ajustes", ajustes(20)))).isEqualTo("sem_permissao");
    for (String x : List.of("/api/champions/historico/geral", "/api/alunos", "/api/mural"))
      assertThat(falha(tv.get(x))).as(x).isEqualTo("sem_permissao");
    assertThat(falha(tv.get("/api/fotos/equipe/" + daniel))).isEqualTo("sem_permissao");
    // Quem vê os painéis também abre a tela, mas só a direção e a secretaria mudam.
    Cliente p = como(Cargo.PROFESSOR);
    assertThat(p.get(ROTA).status()).isEqualTo(200);
    assertThat(p.get(ROTA + "/controle").status()).isEqualTo(200);
    assertThat(falha(p.pedir("PUT", ROTA + "/ajustes", ajustes(20)))).isEqualTo("sem_permissao");
  }

  @Test
  void aniversariantesDoMesComDoisNomesEIdade() {
    nascer("colaborador", daniel, HOJE.withYear(1988));
    dono.sql("UPDATE colaborador SET nome = 'Daniel Prado Reis' WHERE id = ?")
        .param(daniel)
        .update();
    var l = tela().path("aniversariantes");
    assertThat(textos(l, "nome")).containsExactlyInAnyOrder("Ana de Souza", "Daniel Prado");
    assertThat(l.toString()).doesNotContain("2012", "1988", "nascimento", "cpf", "telefone");
    assertThat(pessoa("Ana de Souza").path("turma").asString()).isEqualTo("Canadá");
    assertThat(pessoa("Ana de Souza").path("dia").asInt()).isEqualTo(1);
    assertThat(pessoa("Daniel Prado").path("hoje").asBoolean()).isTrue();
    assertThat(pessoa("Daniel Prado").path("dono").asString()).isEqualTo("equipe");
    assertThat(pessoa("Daniel Prado").path("idade").asInt()).isEqualTo(HOJE.getYear() - 1988);
    assertThat(pessoa("Ana de Souza").path("idade").asInt()).isEqualTo(HOJE.getYear() - 2012);
    // Desmarcada, a idade nem sai do servidor.
    s.pedir("PUT", ROTA + "/ajustes", ajustes(20));
    for (JsonNode x : tela().path("aniversariantes")) assertThat(x.path("idade").isNull()).isTrue();
    // Quem parou de estudar ou saiu da escola não aparece.
    dono.sql("UPDATE aluno SET situacao = 'INATIVO' WHERE id = ?").param(ana).update();
    dono.sql("UPDATE colaborador SET ativo = false WHERE id = ?").param(daniel).update();
    assertThat(tela().path("aniversariantes")).isEmpty();
  }

  @Test
  void aFotoDoAlunoSoComAutorizacaoValendo() {
    porFoto("alunos", ana);
    porFoto("alunos", beto);
    String rota = ROTA + "/fotos/alunos/";
    assertThat(pessoa("Ana de Souza").path("foto").asLong()).isZero();
    assertThat(tv.get(rota + ana).status()).isEqualTo(404);
    for (long id : List.of(ana, beto))
      dono.sql(
              """
              INSERT INTO autorizacao_imagem (aluno_id, data, registrado_por) VALUES (?, ?, 'x')
              """)
          .params(id, HOJE)
          .update();
    assertThat(pessoa("Ana de Souza").path("foto").asLong()).isPositive();
    var foto = tv.baixar(rota + ana);
    assertThat(foto.statusCode()).isEqualTo(200);
    assertThat(foto.headers().firstValue("Content-Type")).contains("image/jpeg");
    // Não faz aniversário neste mês: não está na tela.
    assertThat(tv.get(rota + beto).status()).isEqualTo(404);
    assertThat(tv.get(ROTA + "/fotos/outros/" + ana).status()).isEqualTo(404);
    // A foto continua guardada; o que muda é poder aparecer.
    dono.sql("UPDATE autorizacao_imagem SET revogada_em = now(), revogada_por = 'x'").update();
    assertThat(pessoa("Ana de Souza").path("foto").asLong()).isZero();
    assertThat(tv.get(rota + ana).status()).isEqualTo(404);
  }

  @Test
  void aFotoDaEquipeApareceNoMesDela() {
    porFoto("equipe", daniel);
    String rota = ROTA + "/fotos/equipe/" + daniel;
    assertThat(tv.get(rota).status()).isEqualTo(404);
    nascer("colaborador", daniel, HOJE.withYear(1988));
    assertThat(tv.baixar(rota).statusCode()).isEqualTo(200);
  }

  @Test
  void eventosDaEscolaTodaSemOsInternos() {
    evento("OUTRO", "Feira", HOJE, List.of());
    evento("PRAZO", "Fechar notas", HOJE, List.of());
    evento("REUNIAO_PEDAGOGICA", "Reunião interna", HOJE, List.of());
    evento("OUTRO", "Só do Canadá", HOJE, List.of(turma));
    evento("OUTRO", "Bem longe", HOJE.plusDays(91), List.of());
    var titulos = textos(tela().path("eventos"), "titulo");
    assertThat(titulos)
        .contains("Feira")
        .doesNotContain("Fechar notas", "Reunião interna", "Só do Canadá", "Bem longe");
    for (int i = 0; i < 13; i++) evento("OUTRO", "Dia " + i, HOJE, List.of());
    assertThat(tela().path("eventos")).hasSize(12);
  }

  private void evento(String tipo, String titulo, LocalDate dia, List<Long> turmas) {
    long id =
        dono.sql(
                """
                INSERT INTO evento (tipo, titulo, descricao, inicio, fim, hora_inicio, hora_fim,
                  geral, por, em)
                VALUES (?, ?, 'segredo', ?, ?, '', '', ?, 'x', now()) RETURNING id
                """)
            .params(tipo, titulo, dia, dia, turmas.isEmpty())
            .query(Long.class)
            .single();
    for (long t : turmas)
      dono.sql("INSERT INTO evento_turma (evento_id, turma_id) VALUES (?, ?)")
          .params(id, t)
          .update();
  }

  @Test
  void oAvisoSoPassaNoPeriodoDele() {
    String rota = ROTA + "/avisos";
    s.pedir("POST", rota, aviso(" agora ", HOJE, ""));
    s.pedir("POST", rota, aviso("futuro", HOJE.plusDays(1), ""));
    s.pedir("POST", rota, aviso("passado", HOJE.minusDays(3), HOJE.minusDays(1)));
    var c = s.pedir("POST", rota, aviso("último dia", HOJE.minusDays(3), HOJE)).corpo();
    assertThat(textos(c.path("avisos"), "texto"))
        .containsExactly("futuro", "agora", "último dia", "passado");
    assertThat(c.path("avisos").get(0).path("fim").asString()).isEmpty();
    assertThat(c.path("avisos").get(0).path("por").asString()).isEqualTo("secretaria");
    assertThat(textos(tela().path("avisos"), "texto")).containsExactly("agora", "último dia");
    assertThat(tela().path("avisos").get(0).has("por")).isFalse();
    for (var ruim :
        List.of(
            aviso("x".repeat(201), HOJE, ""),
            aviso("  ", HOJE, ""),
            aviso("ordem", HOJE, HOJE.minusDays(1)),
            aviso("data", HOJE, "31/12/2026")))
      assertThat(falha(s.pedir("POST", rota, ruim))).isEqualTo("dados_invalidos");
    long id = c.path("avisos").get(1).path("id").asLong();
    s.pedir("PUT", rota + "/" + id, aviso("corrigido", HOJE, HOJE));
    assertThat(textos(tela().path("avisos"), "texto")).contains("corrigido");
    s.pedir("DELETE", rota + "/" + id, null);
    assertThat(textos(tela().path("avisos"), "texto")).containsExactly("último dia");
    assertThat(falha(s.pedir("DELETE", rota + "/" + id, null))).isEqualTo("nao_encontrado");
    assertThat(contar("auditoria WHERE modulo = 'tv' AND registro_tipo = 'aviso'")).isEqualTo(6);
  }

  @Test
  void oTempoDeCadaTelaTemLimite() {
    String rota = ROTA + "/ajustes";
    for (Object ruim : List.of(9, 121, 20.5))
      assertThat(falha(s.pedir("PUT", rota, ajustes(ruim))))
          .as("" + ruim)
          .isEqualTo("dados_invalidos");
    var a = s.pedir("PUT", rota, ajustes(30)).corpo().path("ajustes");
    assertThat(a.path("segundos").asInt()).isEqualTo(30);
    assertThat(a.path("avisos").asBoolean()).isFalse();
    assertThat(tela().path("ajustes")).isEqualTo(a);
    assertThat(contar("auditoria WHERE modulo = 'tv' AND acao = 'ALTEROU'")).isEqualTo(1);
  }

  @Test
  void oChampionsVaiComOsCincoPlacares() {
    Resposta r =
        s.pedir(
            "PUT",
            "/api/champions/semanas/" + HOJE + "/turmas/" + turma,
            Map.of(
                "itens", List.of(Map.of("criterioId", 1, "quantidade", 1, "alunoIds", List.of()))));
    assertThat(r.codigo()).isEqualTo("pontos_do_clube");
    var t = tela();
    assertThat(t.path("criterios")).hasSize(3);
    assertThat(t.path("placares").propertyNames()).containsExactly("1", "2", "3", "4", "geral");
    var canada = t.path("placares").path("geral").path("turmas").get(0);
    assertThat(canada.path("nome").asString()).isEqualTo("Canadá");
    assertThat(canada.path("posicao").asInt()).isEqualTo(1);
  }
}
