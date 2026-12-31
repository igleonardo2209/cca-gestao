package br.com.cca.gestao.arquivos;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.AntivirusDeTeste;
import br.com.cca.gestao.apoio.Banco;
import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.arquivos.aplicacao.Anexos;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.http.HttpRequest.BodyPublishers;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

class AnexosTest extends ComTurma {
  private static final String ROTA = "/api/arquivos";
  private static final byte[] PDF = "%PDF-1.7 conteúdo que ninguém lê no disco".getBytes();

  @Autowired private Anexos anexos;
  private Cliente c;
  private Cliente p;

  @BeforeEach
  void entrarNosDois() {
    c = como(Cargo.COORDENACAO);
    p = como(Cargo.PROFESSOR);
  }

  private static long enviar(Cliente quem, String nome) {
    var r = quem.enviar(ROTA, "arquivo", nome, PDF);
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    return r.corpo().path("id").asLong();
  }

  private static String recusa(Cliente quem, String nome, byte[] conteudo) {
    return quem.enviar(ROTA, "arquivo", nome, conteudo).codigo();
  }

  private static Map<String, Object> evento(List<Long> turmas, Object anexos) {
    Map<String, Object> m = new HashMap<>();
    m.put("tipo", "OUTRO");
    m.put("titulo", "Reunião");
    m.put("descricao", "");
    m.put("inicio", HOJE.toString());
    m.put("fim", HOJE.toString());
    m.put("horaInicio", "");
    m.put("horaFim", "");
    m.put("turmaIds", turmas);
    m.put("anexoIds", anexos);
    return m;
  }

  private static Map<String, Object> comunicado(java.time.LocalDate dia, List<Long> anexos) {
    return Map.of(
        "titulo", "Aviso",
        "conteudo", "x",
        "publicacao", dia.toString(),
        "prioridade", "NORMAL",
        "anexoIds", anexos);
  }

  private static List<String> nomes(JsonNode registro) {
    List<String> l = new ArrayList<>();
    registro.path("anexos").forEach(a -> l.add(a.path("nome").asString()));
    return l;
  }

  private static long noDisco() throws IOException {
    try (var l = Files.walk(Banco.PASTA)) {
      return l.filter(Files::isRegularFile).count();
    }
  }

  private static byte[] pacote(String... itens) throws IOException {
    ByteArrayOutputStream b = new ByteArrayOutputStream();
    try (ZipOutputStream z = new ZipOutputStream(b)) {
      for (String i : itens) {
        z.putNextEntry(new ZipEntry(i));
        z.write('x');
      }
    }
    return b.toByteArray();
  }

  @Test
  void anexoSegueOEvento() throws IOException {
    long antes = noDisco();
    long id = enviar(c, "Programação da reunião.pdf");
    assertThat(noDisco()).isEqualTo(antes + 1);
    // Ainda solto: só quem enviou abre.
    assertThat(c.baixar(ROTA + "/" + id).body()).isEqualTo(PDF);
    assertThat(p.get(ROTA + "/" + id).status()).isEqualTo(404);

    JsonNode e = c.pedir("POST", "/api/eventos", evento(List.of(), List.of(id))).corpo();
    assertThat(nomes(e)).containsExactly("Programação da reunião.pdf");
    assertThat(e.path("anexos").get(0).path("tamanho").asInt()).isEqualTo(PDF.length);
    var r = p.baixar(ROTA + "/" + id);
    assertThat(r.body()).isEqualTo(PDF);
    assertThat(r.headers().firstValue("Content-Type")).hasValue("application/octet-stream");
    assertThat(r.headers().firstValue("X-Content-Type-Options")).hasValue("nosniff");
    assertThat(r.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
    assertThat(r.headers().firstValue("Content-Disposition").orElse("")).startsWith("attachment");
    String dia = "?de=" + HOJE + "&ate=" + HOJE;
    JsonNode lista = p.get("/api/calendario" + dia).corpo();
    assertThat(lista.valueStream().filter(x -> x.path("anexos").size() == 1)).hasSize(1);

    // Quem salva sem falar de anexos não os perde; lista vazia retira.
    String rota = "/api/eventos/" + e.path("id").asLong();
    assertThat(nomes(c.pedir("PUT", rota, evento(List.of(), null)).corpo())).hasSize(1);
    assertThat(nomes(c.pedir("PUT", rota, evento(List.of(), List.of())).corpo())).isEmpty();
    assertThat(p.get(ROTA + "/" + id).status()).isEqualTo(404);
    String mudou =
        "auditoria WHERE registro_tipo = 'evento' AND campos::text LIKE '%\"anexoIds\"%'";
    assertThat(contar(mudou)).isEqualTo(2);
  }

  @Test
  void anexoDeTurmaSoParaQuemVeATurma() {
    long outra = pessoa(Cargo.PROFESSOR, "outra");
    long dela = turma("Dela", outra, "08:00", "09:00");
    long id = enviar(c, "a.pdf");
    var e = c.pedir("POST", "/api/eventos", evento(List.of(dela), List.of(id))).corpo();
    assertThat(como("outra").get(ROTA + "/" + id).status()).isEqualTo(200);
    assertThat(p.get(ROTA + "/" + id).status()).isEqualTo(404);
    c.pedir("DELETE", "/api/eventos/" + e.path("id").asLong(), null);
    assertThat(c.get(ROTA + "/" + id).status()).isEqualTo(404);
  }

  @Test
  void comunicadoAgendadoAindaNaoAbre() {
    Cliente d = como(Cargo.DIRECAO);
    long id = enviar(d, "a.pdf");
    var r = d.pedir("POST", "/api/comunicados", comunicado(HOJE.plusDays(1), List.of(id)));
    assertThat(nomes(r.corpo())).containsExactly("a.pdf");
    assertThat(p.get(ROTA + "/" + id).status()).isEqualTo(404);
    dono.sql("UPDATE comunicado SET publicacao = current_date - 1").update();
    assertThat(p.get(ROTA + "/" + id).status()).isEqualTo(200);
    assertThat(p.get("/api/comunicados").corpo().get(0).path("anexos").asInt()).isEqualTo(1);
    long rota = r.corpo().path("id").asLong();
    assertThat(nomes(p.get("/api/comunicados/" + rota).corpo())).containsExactly("a.pdf");
  }

  @Test
  void soLigaOQueAPessoaEnviou() {
    Cliente d = como(Cargo.DIRECAO);
    long id = enviar(d, "a.pdf");
    assertThat(c.pedir("POST", "/api/eventos", evento(List.of(), List.of(id))).status())
        .isEqualTo(400);
    assertThat(contar("evento")).isZero();
    assertThat(c.pedir("POST", "/api/eventos", evento(List.of(), List.of(999))).status())
        .isEqualTo(400);
    // O de um registro não passa para outro.
    long meu = enviar(d, "b.pdf");
    d.pedir("POST", "/api/eventos", evento(List.of(), List.of(meu)));
    assertThat(d.pedir("POST", "/api/comunicados", comunicado(HOJE, List.of(meu))).status())
        .isEqualTo(400);
    List<Long> seis = new ArrayList<>();
    for (int i = 0; i < 6; i++) seis.add(enviar(c, i + ".pdf"));
    assertThat(c.pedir("POST", "/api/eventos", evento(List.of(), seis)).status()).isEqualTo(400);
    assertThat(c.pedir("POST", "/api/eventos", evento(List.of(), seis.subList(0, 5))).status())
        .isEqualTo(200);
  }

  @Test
  void recusaODisfarcadoEOPerigoso() throws IOException {
    long antes = noDisco();
    assertThat(recusa(c, "a.exe", PDF)).isEqualTo("arquivo_tipo");
    assertThat(recusa(c, "pdf", PDF)).isEqualTo("arquivo_tipo");
    assertThat(recusa(c, "a.pdf", new byte[0])).isEqualTo("arquivo_ilegivel");
    assertThat(recusa(c, "a.pdf", "MZ programa".getBytes())).isEqualTo("arquivo_conteudo");
    assertThat(recusa(c, "a.png", "<html><script>".getBytes())).isEqualTo("arquivo_conteudo");
    assertThat(recusa(c, "a.docx", pacote("outro"))).isEqualTo("arquivo_conteudo");
    assertThat(recusa(c, "a.docx", pacote("[Content_Types].xml", "xl/a.xml")))
        .isEqualTo("arquivo_conteudo");
    assertThat(
            recusa(c, "a.docx", pacote("[Content_Types].xml", "word/a.xml", "word/vbaProject.bin")))
        .isEqualTo("arquivo_conteudo");
    byte[] grande = new byte[Anexos.MAX_BYTES + 1];
    System.arraycopy(PDF, 0, grande, 0, PDF.length);
    assertThat(recusa(c, "a.pdf", grande)).isEqualTo("arquivo_grande");
    byte[] virus = ("%PDF-1.7 " + AntivirusDeTeste.MARCA).getBytes();
    assertThat(recusa(p, "a.pdf", virus)).isEqualTo("arquivo_perigoso");
    assertThat(contar("alerta_seguranca WHERE tipo = 'ARQUIVO_PERIGOSO'")).isEqualTo(1);
    assertThat(contar("arquivo")).isZero();
    assertThat(noDisco()).isEqualTo(antes);
  }

  @Test
  void bombaDeCompactacaoERecusada() throws IOException {
    ByteArrayOutputStream b = new ByteArrayOutputStream();
    byte[] zeros = new byte[1024 * 1024];
    try (ZipOutputStream z = new ZipOutputStream(b)) {
      z.putNextEntry(new ZipEntry("[Content_Types].xml"));
      z.putNextEntry(new ZipEntry("word/a.xml"));
      for (int i = 0; i < 201; i++) z.write(zeros);
    }
    assertThat(b.size()).isLessThan(Anexos.MAX_BYTES);
    assertThat(recusa(c, "a.docx", b.toByteArray())).isEqualTo("arquivo_conteudo");
  }

  @Test
  void aceitaTodosOsFormatos() throws IOException {
    assertThat(
            c.enviar(ROTA, "arquivo", "a.docx", pacote("[Content_Types].xml", "word/a")).status())
        .isEqualTo(200);
    assertThat(c.enviar(ROTA, "arquivo", "a.xlsx", pacote("[Content_Types].xml", "xl/a")).status())
        .isEqualTo(200);
    assertThat(c.enviar(ROTA, "arquivo", "a.pptx", pacote("[Content_Types].xml", "ppt/a")).status())
        .isEqualTo(200);
    byte[] png = "\u0089PNG\r\n\u001a\n...".getBytes(StandardCharsets.ISO_8859_1);
    assertThat(c.enviar(ROTA, "arquivo", "A.PNG", png).status()).isEqualTo(200);
    byte[] jpg = "\u00ff\u00d8\u00ff\u00e0".getBytes(StandardCharsets.ISO_8859_1);
    assertThat(c.enviar(ROTA, "arquivo", "a.jpeg", jpg).status()).isEqualTo(200);
  }

  /** Sem antivírus, nada entra: melhor recusar do que guardar sem conferir. */
  @Test
  void semAntivirusNadaEntra() {
    AntivirusDeTeste.foraDoAr = true;
    try {
      var r = c.enviar(ROTA, "arquivo", "a.pdf", PDF);
      assertThat(r.status()).isEqualTo(503);
      assertThat(r.codigo()).isEqualTo("antivirus_fora");
    } finally {
      AntivirusDeTeste.foraDoAr = false;
    }
    assertThat(contar("arquivo")).isZero();
  }

  @Test
  void ficaCifradoENoDiscoNaoSeSabeDeQuemE() throws IOException {
    enviar(c, "Laudo da Ana.pdf");
    String chave = dono.sql("SELECT chave FROM arquivo").query(String.class).single();
    Path f = Banco.PASTA.resolve(chave.substring(0, 2)).resolve(chave);
    assertThat(new String(Files.readAllBytes(f), StandardCharsets.ISO_8859_1))
        .doesNotContain("PDF", "Laudo");
    // Mexer no arquivo em disco é percebido: a resposta não traz o conteúdo trocado.
    byte[] b = Files.readAllBytes(f);
    b[b.length - 1] ^= 1;
    Files.write(f, b);
    long id = dono.sql("SELECT id FROM arquivo").query(Long.class).single();
    assertThat(c.get(ROTA + "/" + id).status()).isEqualTo(500);
    Files.delete(f);
    assertThat(c.get(ROTA + "/" + id).status()).isEqualTo(404);
  }

  @Test
  void nomeSemPastaNemCaractereInvisivel() {
    assertThat(
            c.enviar(ROTA, "arquivo", "../../etc/x\u202e.pdf", PDF).corpo().path("nome").asString())
        .isEqualTo("x.pdf");
    String longo = "n".repeat(200) + ".pdf";
    assertThat(c.enviar(ROTA, "arquivo", longo, PDF).corpo().path("nome").asString())
        .hasSize(120)
        .endsWith(".pdf");
  }

  @Test
  void soltoSaiDepoisDeUmDia() throws IOException {
    long antes = noDisco();
    long usado = enviar(c, "usado.pdf");
    c.pedir("POST", "/api/eventos", evento(List.of(), List.of(usado)));
    long novo = enviar(c, "novo.pdf");
    long velho = enviar(c, "velho.pdf");
    dono.sql("UPDATE arquivo SET solto_em = now() - interval '25 hours' WHERE id = ?")
        .param(velho)
        .update();
    anexos.limparSoltos();
    assertThat(dono.sql("SELECT id FROM arquivo ORDER BY id").query(Long.class).list())
        .containsExactly(usado, novo);
    assertThat(noDisco()).isEqualTo(antes + 2);
  }

  @Test
  void limiteDeSoltosPorPessoa() {
    enviar(c, "a.pdf");
    dono.sql(
            """
            INSERT INTO arquivo (chave, nome, tamanho, usuario_id, solto_em)
            SELECT 'k' || g, 'x.pdf', 1, a.usuario_id, now() FROM arquivo a, generate_series(1, 49) g
            """)
        .update();
    assertThat(recusa(c, "a.pdf", PDF)).isEqualTo("muitas_tentativas");
    assertThat(p.enviar(ROTA, "arquivo", "a.pdf", PDF).status()).isEqualTo(200);
  }

  @Test
  void contaDaTvNaoEnvia() {
    assertThat(como(Cargo.PAINEL).enviar(ROTA, "arquivo", "a.pdf", PDF).status()).isEqualTo(403);
  }

  /** Achado na varredura da Fase 8: antes, o administrador recebia aviso de falha do sistema. */
  @Test
  void envioMalformadoNaoEhFalhaDoSistema() {
    Cliente c = como(Cargo.SECRETARIA);
    String parte =
        "--limite\r\nContent-Disposition: form-data; name=\"arquivo\"; filename=\"a.pdf\"\r\n";
    for (String rota : List.of("/api/arquivos", "/api/alunos/importacao"))
      for (var envio :
          List.of(
              Map.entry("application/json", "{\"arquivo\":\"x\"}"),
              Map.entry("multipart/form-data", "sem limite"),
              Map.entry("multipart/form-data; boundary=limite", parte),
              Map.entry("multipart/form-data; boundary=limite", "nada")))
        assertThat(
                c.mandar("POST", rota, envio.getKey(), BodyPublishers.ofString(envio.getValue()))
                    .status())
            .as(rota + " " + envio)
            .isEqualTo(400);
  }
}
