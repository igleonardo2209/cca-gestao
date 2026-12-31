package br.com.cca.gestao.arquivos;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Banco;
import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class FotosTest extends ComTurma {
  private long daniel;
  private long outra;
  private long turma;
  private long ana;
  private long bia;
  private Cliente s;
  private Cliente p;

  @BeforeEach
  void preparar() {
    daniel = ids.get(Cargo.PROFESSOR);
    outra = pessoa(Cargo.PROFESSOR, "outra");
    turma = turma("Um", daniel, "00:00", "23:59");
    ana = aluno("Ana", turma);
    bia = aluno("Bia", turma("Dois", outra, "00:00", "23:59"));
    s = como(Cargo.SECRETARIA);
    p = como(Cargo.PROFESSOR);
  }

  private static byte[] jpeg(int lado) {
    try {
      ByteArrayOutputStream b = new ByteArrayOutputStream();
      ImageIO.write(new BufferedImage(lado, lado, BufferedImage.TYPE_INT_RGB), "jpeg", b);
      return b.toByteArray();
    } catch (IOException e) {
      throw new IllegalStateException(e);
    }
  }

  /** Um comentário dentro da imagem, onde os aparelhos guardam local e modelo. */
  private static byte[] comSegredo() {
    byte[] j = jpeg(320);
    byte[] texto = "GPS-SECRETO".getBytes(StandardCharsets.US_ASCII);
    ByteArrayOutputStream b = new ByteArrayOutputStream();
    b.write(j, 0, 2);
    b.write(0xff);
    b.write(0xfe);
    b.write(0);
    b.write(texto.length + 2);
    b.writeBytes(texto);
    b.write(j, 2, j.length - 2);
    return b.toByteArray();
  }

  private static Map<String, String> corpo(byte[] imagem) {
    return Map.of("imagem", "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(imagem));
  }

  private static Cliente.Resposta trocar(Cliente quem, String de, long id) {
    return quem.pedir("PUT", "/api/fotos/" + de + "/" + id, corpo(jpeg(320)));
  }

  private static long foto(Cliente quem, String de, long id) {
    var r = trocar(quem, de, id);
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    return r.corpo().path("foto").asLong();
  }

  private static long noDisco() throws IOException {
    try (var l = Files.walk(Banco.PASTA)) {
      return l.filter(Files::isRegularFile).count();
    }
  }

  private static JsonNode com(JsonNode lista, String campo, String valor) {
    return lista
        .valueStream()
        .filter(x -> x.path(campo).asString().equals(valor))
        .findFirst()
        .orElseThrow();
  }

  @Test
  void trocaMudaAVersaoEApagaAAntiga() throws IOException {
    long antes = noDisco();
    long primeira = foto(s, "alunos", ana);
    long segunda = foto(s, "alunos", ana);
    assertThat(segunda).isGreaterThan(primeira);
    assertThat(noDisco()).isEqualTo(antes + 1);
    JsonNode ficha = s.get("/api/alunos/" + ana).corpo();
    assertThat(ficha.path("foto").asLong()).isEqualTo(segunda);
    assertThat(ficha.path("movimentos").valueStream().map(m -> m.path("tipo").asString()))
        .endsWith("FOTO", "FOTO");
    var r = s.baixar("/api/fotos/alunos/" + ana);
    assertThat(r.headers().firstValue("Content-Type")).hasValue("image/jpeg");
    assertThat(r.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
    assertThat(ImageIO.read(new ByteArrayInputStream(r.body())).getWidth()).isEqualTo(320);

    assertThat(s.pedir("DELETE", "/api/fotos/alunos/" + ana, null).corpo().path("foto").asInt())
        .isZero();
    assertThat(s.get("/api/fotos/alunos/" + ana).status()).isEqualTo(404);
    assertThat(s.pedir("DELETE", "/api/fotos/alunos/" + ana, null).status()).isEqualTo(404);
    assertThat(noDisco()).isEqualTo(antes);
    assertThat(
            dono.sql("SELECT acao FROM auditoria WHERE modulo = 'fotos' ORDER BY id")
                .query(String.class)
                .list())
        .containsExactly("CRIOU", "ALTEROU", "EXCLUIU");
    assertThat(contar("auditoria WHERE campos::text LIKE '%base64%'")).isZero();
  }

  @Test
  void localEAparelhoNaoFicam() {
    assertThat(new String(comSegredo(), StandardCharsets.ISO_8859_1)).contains("GPS-SECRETO");
    var r = s.pedir("PUT", "/api/fotos/alunos/" + ana, corpo(comSegredo()));
    assertThat(r.status()).isEqualTo(200);
    byte[] guardada = s.baixar("/api/fotos/alunos/" + ana).body();
    assertThat(new String(guardada, StandardCharsets.ISO_8859_1)).doesNotContain("GPS-SECRETO");
  }

  @Test
  void soAceitaJpegDeVerdade() {
    String rota = "/api/fotos/alunos/" + ana;
    byte[] cortada = java.util.Arrays.copyOf(jpeg(320), 40);
    for (Object ruim :
        List.of(
            Map.of("imagem", "data:image/svg+xml;base64,PHN2Zz4="),
            Map.of("imagem", "https://exemplo.test/foto.jpg"),
            Map.of("imagem", "data:image/jpeg;base64,###"),
            Map.of("imagem", "data:image/jpeg;base64,"),
            Map.of("imagem", "data:image/jpeg;base64," + "A".repeat(300_000)),
            Map.of(),
            corpo("<html>".getBytes()),
            corpo(cortada),
            corpo(jpeg(1025)))) {
      var r = s.pedir("PUT", rota, ruim);
      assertThat(r.status()).isEqualTo(400);
      assertThat(r.codigo()).isEqualTo("dados_invalidos");
    }
    assertThat(contar("foto")).isZero();
  }

  @Test
  void cadaPessoaTrocaAPropriaESoQuemEditaTrocaADosOutros() {
    long minha = foto(p, "equipe", daniel);
    assertThat(p.get("/api/sessao").corpo().path("foto").asLong()).isEqualTo(minha);
    assertThat(trocar(p, "equipe", outra).codigo()).isEqualTo("sem_permissao");
    assertThat(p.pedir("DELETE", "/api/fotos/equipe/" + outra, null).status()).isEqualTo(403);
    assertThat(trocar(p, "alunos", ana).codigo()).isEqualTo("sem_permissao");
    // A equipe se vê entre si.
    Cliente d = como(Cargo.DIRECAO);
    long dela = foto(d, "equipe", outra);
    assertThat(p.get("/api/fotos/equipe/" + outra).status()).isEqualTo(200);
    assertThat(d.get("/api/professores/" + outra).corpo().path("foto").asLong()).isEqualTo(dela);
    JsonNode contas = d.get("/api/usuarios").corpo();
    assertThat(com(contas, "nome", "outra").path("foto").asLong()).isEqualTo(dela);
    assertThat(d.get("/api/usuarios/" + outra).corpo().path("foto").asLong()).isEqualTo(dela);
    // A TV não é uma pessoa, nem abre foto por aqui.
    long tv = ids.get(Cargo.PAINEL);
    assertThat(trocar(d, "equipe", tv).status()).isEqualTo(404);
    assertThat(como(Cargo.PAINEL).get("/api/fotos/equipe/" + outra).status()).isEqualTo(403);
  }

  @Test
  void professorNaoAbreAFotoDeAlunoQueNaoEDele() {
    foto(s, "alunos", ana);
    foto(s, "alunos", bia);
    assertThat(p.get("/api/fotos/alunos/" + ana).status()).isEqualTo(200);
    assertThat(p.get("/api/fotos/alunos/" + bia).status()).isEqualTo(404);
    assertThat(navegador().get("/api/fotos/alunos/" + ana).status()).isEqualTo(401);
  }

  @Test
  void apareceNaTurmaENaChamada() {
    long v = foto(s, "alunos", ana);
    JsonNode t = p.get("/api/turmas/" + turma).corpo().path("alunos").get(0);
    assertThat(t.path("foto").asLong()).isEqualTo(v);
    JsonNode aula = p.get("/api/turmas/" + turma + "/aulas/" + HOJE).corpo();
    assertThat(aula.path("alunos").get(0).path("foto").asLong()).isEqualTo(v);
    JsonNode tarefas = p.get("/api/turmas/" + turma + "/tarefas").corpo();
    assertThat(tarefas.path("alunos").get(0).path("foto").asLong()).isEqualTo(v);
  }

  @Test
  void autorizacaoDeImagem() throws IOException {
    long antes = noDisco();
    String rota = "/api/alunos/" + ana + "/imagem";
    Map<String, Object> dela = new HashMap<>();
    dela.put("responsavelId", null);
    dela.put("data", HOJE.toString());
    dono.sql("UPDATE aluno SET nascimento = ?").param(HOJE.minusYears(18).plusDays(1)).update();
    assertThat(s.pedir("POST", rota, dela).codigo()).isEqualTo("imagem_menor");
    long mae =
        dono.sql(
                """
                INSERT INTO responsavel (nome, telefone, email, endereco)
                SELECT 'Mãe', '', '', endereco FROM aluno LIMIT 1 RETURNING id
                """)
            .query(Long.class)
            .single();
    Map<String, Object> daMae = Map.of("responsavelId", mae, "data", HOJE.toString());
    // Só responsável deste aluno.
    assertThat(s.pedir("POST", rota, daMae).status()).isEqualTo(400);
    dono.sql("UPDATE aluno SET nascimento = ?").param(HOJE.minusYears(18)).update();
    dela.put("data", HOJE.plusDays(1).toString());
    assertThat(s.pedir("POST", rota, dela).status()).isEqualTo(400);
    dela.put("data", HOJE.toString());
    JsonNode i = s.pedir("POST", rota, dela).corpo().path("imagem");
    assertThat(i.path("por").asString()).isEqualTo("Ana");
    assertThat(i.path("revogadaEm").isNull()).isTrue();
    assertThat(i.path("registradoPor").asString()).isEqualTo("secretaria");
    assertThat(s.pedir("POST", rota, dela).codigo()).isEqualTo("imagem_autorizada");
    foto(s, "alunos", ana);

    // Retirar apaga a foto na hora e impede outra até nova autorização.
    i = s.pedir("DELETE", rota, null).corpo().path("imagem");
    assertThat(i.path("revogadaEm").isNull()).isFalse();
    assertThat(s.get("/api/fotos/alunos/" + ana).status()).isEqualTo(404);
    assertThat(noDisco()).isEqualTo(antes);
    assertThat(trocar(s, "alunos", ana).codigo()).isEqualTo("imagem_revogada");
    assertThat(s.pedir("DELETE", rota, null).status()).isEqualTo(404);
    JsonNode ficha = s.get("/api/alunos/" + ana).corpo();
    assertThat(ficha.path("foto").asLong()).isZero();
    assertThat(ficha.path("imagem").path("revogadaEm").isNull()).isFalse();
    assertThat(s.pedir("POST", rota, dela).status()).isEqualTo(200);
    assertThat(trocar(s, "alunos", ana).status()).isEqualTo(200);
    assertThat(p.pedir("POST", rota, dela).status()).isEqualTo(403);
  }

  @Test
  void muralMostraSoQuemEstaAtivoESemContato() {
    long v = foto(s, "alunos", ana);
    dono.sql("UPDATE aluno SET situacao = 'INATIVO' WHERE id = ?").param(bia).update();
    dono.sql("UPDATE colaborador SET idiomas = '{Inglês,Espanhol}' WHERE id = ?")
        .param(daniel)
        .update();
    JsonNode m = s.get("/api/mural").corpo();
    JsonNode l = m.path("pessoas");
    List<String> nomes = new ArrayList<>();
    l.forEach(x -> nomes.add(x.path("nome").asString()));
    assertThat(nomes).contains("Ana", "outra").doesNotContain("Bia", "painel");
    JsonNode a = com(l, "nome", "Ana");
    assertThat(a.propertyNames())
        .containsExactlyInAnyOrder("dono", "id", "nome", "grupo", "detalhe", "turmaIds", "foto");
    assertThat(a.path("foto").asLong()).isEqualTo(v);
    assertThat(a.path("turmaIds").toString()).isEqualTo("[" + turma + "]");
    JsonNode prof = com(l, "nome", "professor");
    assertThat(prof.path("grupo").asString()).isEqualTo("PROFESSOR");
    assertThat(prof.path("detalhe").asString()).isEqualTo("Inglês, Espanhol");
    // O professor vê a equipe e só os alunos dele.
    dono.sql("UPDATE aluno SET situacao = 'ATIVO'").update();
    JsonNode dele = p.get("/api/mural").corpo();
    assertThat(dele.path("turmas")).hasSize(1);
    assertThat(
            dele.path("pessoas")
                .valueStream()
                .filter(x -> x.path("dono").asString().equals("alunos")))
        .hasSize(1);
  }
}
