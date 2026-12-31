package br.com.cca.gestao.catalogo;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.AntivirusDeTeste;
import br.com.cca.gestao.apoio.Banco;
import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.arquivos.infra.Armazem;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.Permissoes;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

/** Os mesmos casos de pdf-dos-livros.spec.ts, e o que só existe no servidor. */
class PdfsDosLivrosTest extends ComTurma {
  private static final String LIVRO = "/api/livros/1";
  private static final byte[] PDF = pdf("livro");

  @Autowired private Armazem armazem;
  private Cliente d;

  @BeforeEach
  void entrar() {
    d = como(Cargo.DIRECAO);
  }

  @AfterEach
  void religar() {
    AntivirusDeTeste.foraDoAr = false;
  }

  private static byte[] pdf(String conteudo) {
    return ("%PDF-1.7\n" + conteudo).getBytes(StandardCharsets.UTF_8);
  }

  private static Resposta por(Cliente c, String rota, String nome, byte[] conteudo) {
    return c.enviar("PUT", LIVRO + rota, "arquivo", nome, conteudo);
  }

  private static JsonNode ok(Resposta r) {
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    return r.corpo();
  }

  private String chave(String prova) {
    return dono.sql("SELECT chave FROM pdf_livro WHERE coalesce(prova, '') = ?")
        .param(prova)
        .query(String.class)
        .single();
  }

  private static Path noDisco(String chave) {
    return Banco.PASTA.resolve(chave.substring(0, 2)).resolve(chave);
  }

  private static long parciais() throws IOException {
    try (Stream<Path> s = Files.walk(Banco.PASTA)) {
      return s.filter(p -> p.toString().endsWith(".parcial")).count();
    }
  }

  @Test
  void guardaCifradoMostraNaFichaEDevolveIgual() throws IOException {
    JsonNode r = ok(por(d, "/pdf", "C:\\meus\\Livro Um.pdf", PDF));
    assertThat(r.path("nome").asString()).isEqualTo("Livro Um.pdf");
    assertThat(r.path("tamanho").asInt()).isEqualTo(PDF.length);
    assertThat(r.path("primeira").asInt()).isEqualTo(1);
    assertThat(ok(d.get(LIVRO)).path("pdf")).isEqualTo(r);
    assertThat(ok(d.get("/api/livros")).path(0).path("pdf")).isEqualTo(r);
    assertThat(ok(d.get("/api/gerador")).path("livros").path(0).path("pdf")).isEqualTo(r);

    String cru = Files.readString(noDisco(chave("")), StandardCharsets.ISO_8859_1);
    assertThat(cru).doesNotContain("PDF").doesNotContain("livro");
    var b = d.baixar(LIVRO + "/pdf");
    assertThat(b.body()).isEqualTo(PDF);
    assertThat(b.headers().firstValue("Content-Type")).hasValue("application/octet-stream");
    assertThat(b.headers().firstValue("Content-Disposition").orElseThrow())
        .startsWith("attachment");
    assertThat(b.headers().firstValue("Cache-Control").orElseThrow()).contains("no-store");
  }

  @Test
  void livroMaiorQueOLimiteDosAnexosPassaInteiro() {
    byte[] grande = new byte[30 * 1024 * 1024 + 7];
    new Random(1).nextBytes(grande);
    System.arraycopy(PDF, 0, grande, 0, PDF.length);
    assertThat(ok(por(d, "/pdf", "grande.pdf", grande)).path("tamanho").asInt())
        .isEqualTo(grande.length);
    assertThat(d.baixar(LIVRO + "/pdf").body()).isEqualTo(grande);
    // Nas outras rotas o limite continua o de antes.
    assertThat(d.enviar("/api/arquivos", "arquivo", "a.pdf", new byte[10 * 1024 * 1024 + 9]))
        .extracting(Resposta::status)
        .isNotEqualTo(200);
  }

  @Test
  void recusaOQueNaoEPdfOuEPerigosoENaoDeixaPedaco() throws IOException {
    assertThat(por(d, "/pdf", "livro.pdf", "MZ programa".getBytes()).codigo())
        .isEqualTo("pdf_tipo");
    assertThat(por(d, "/pdf", "livro.exe", PDF).codigo()).isEqualTo("pdf_tipo");
    assertThat(por(d, "/pdf", "livro.pdf", new byte[0]).codigo()).isEqualTo("pdf_tipo");
    assertThat(por(d, "/pdf", "livro.pdf", pdf(AntivirusDeTeste.MARCA)).codigo())
        .isEqualTo("arquivo_perigoso");
    AntivirusDeTeste.foraDoAr = true;
    assertThat(por(d, "/pdf", "livro.pdf", PDF).codigo()).isEqualTo("antivirus_fora");
    assertThat(d.enviar("PUT", LIVRO + "/pdf", "outro", "livro.pdf", PDF).codigo())
        .isEqualTo("dados_invalidos");
    assertThat(d.pedir("PUT", LIVRO + "/pdf", Map.of("nome", "livro.pdf")).codigo())
        .isEqualTo("dados_invalidos");
    assertThat(d.get(LIVRO + "/pdf").status()).isEqualTo(404);
    assertThat(contar("pdf_livro")).isZero();
    assertThat(parciais()).isZero();
  }

  @Test
  void passouDeCemMegabytesNaoEntra() throws IOException {
    byte[] demais = new byte[100 * 1024 * 1024 + 1];
    System.arraycopy(PDF, 0, demais, 0, PDF.length);
    assertThat(por(d, "/pdf", "livro.pdf", demais).codigo()).isEqualTo("pdf_grande");
    assertThat(parciais()).isZero();
  }

  @Test
  void trocarApagaOAnteriorERecomecaANumeracao() {
    ok(por(d, "/pdf", "a.pdf", PDF));
    String antiga = chave("");
    assertThat(ok(d.pedir("PATCH", LIVRO + "/pdf", Map.of("primeira", 7))).path("primeira").asInt())
        .isEqualTo(7);
    for (int n : new int[] {0, 201})
      assertThat(d.pedir("PATCH", LIVRO + "/pdf", Map.of("primeira", n)).codigo())
          .isEqualTo("dados_invalidos");
    assertThat(ok(por(d, "/pdf", "b.pdf", pdf("outro"))).path("primeira").asInt()).isEqualTo(1);
    assertThat(noDisco(antiga)).doesNotExist();
    assertThat(d.baixar(LIVRO + "/pdf").body()).isEqualTo(pdf("outro"));
    String nova = chave("");
    assertThat(d.pedir("DELETE", LIVRO + "/pdf", null).status()).isEqualTo(200);
    assertThat(noDisco(nova)).doesNotExist();
    assertThat(d.pedir("DELETE", LIVRO + "/pdf", null).status()).isEqualTo(404);
    assertThat(d.pedir("PATCH", LIVRO + "/pdf", Map.of("primeira", 2)).status()).isEqualTo(404);
  }

  @Test
  void provaEntraSoNaLacunaDoBoletim() {
    ok(por(d, "/pdf", "livro.pdf", PDF));
    ok(por(d, "/provas/1-2", "a.pdf", pdf("um")));
    ok(por(d, "/provas/15-16", "b.pdf", pdf("oito")));
    for (String n : List.of("2-3", "17-18", "x", "1"))
      assertThat(por(d, "/provas/" + n, "a.pdf", PDF).status()).as(n).isEqualTo(404);
    assertThat(d.get(LIVRO + "/provas/3-4").status()).isEqualTo(404);
    assertThat(d.pedir("PATCH", LIVRO + "/provas/1-2", Map.of("primeira", 2)).status())
        .isIn(404, 405);
    assertThat(d.pedir("DELETE", LIVRO + "/provas/1-2", null).status()).isEqualTo(200);
    JsonNode l = ok(d.get(LIVRO));
    assertThat(l.path("provasPdf").propertyNames()).containsExactly("15-16");
    assertThat(l.path("pdf").path("nome").asString()).isEqualTo("livro.pdf");
  }

  @Test
  void gabaritoFicaAoLadoDaProvaSemSeMisturar() {
    ok(por(d, "/provas/1-2", "prova.pdf", pdf("prova")));
    ok(por(d, "/gabaritos/1-2", "respostas.pdf", pdf("respostas")));
    ok(por(d, "/gabaritos/3-4", "outras.pdf", pdf("outras")));
    assertThat(por(d, "/gabaritos/2-3", "x.pdf", PDF).status()).isEqualTo(404);
    assertThat(d.get(LIVRO + "/provas/3-4").status()).isEqualTo(404);
    assertThat(d.pedir("DELETE", LIVRO + "/provas/1-2", null).status()).isEqualTo(200);
    JsonNode l = ok(d.get(LIVRO));
    assertThat(l.path("provasPdf").isEmpty()).isTrue();
    assertThat(l.path("gabaritosPdf").propertyNames()).containsExactly("1-2", "3-4");
    JsonNode g = ok(d.get("/api/gerador")).path("livros").path(0);
    assertThat(g.path("gabaritos").propertyNames()).containsExactly("1-2", "3-4");

    Cliente p = como(Cargo.PROFESSOR);
    assertThat(p.baixar(LIVRO + "/gabaritos/1-2").body()).isEqualTo(pdf("respostas"));
    assertThat(por(p, "/gabaritos/1-2", "x.pdf", PDF).status()).isEqualTo(403);
    assertThat(p.pedir("DELETE", LIVRO + "/gabaritos/1-2", null).status()).isEqualTo(403);
    assertThat(contar("auditoria WHERE acao = 'CONSULTOU' AND campos::text LIKE '%gabaritosPdf%'"))
        .isEqualTo(1);
    ok(por(d, "/gabaritos/1-2", "novas.pdf", pdf("novas")));
    assertThat(d.baixar(LIVRO + "/gabaritos/1-2").body()).isEqualTo(pdf("novas"));
    assertThat(d.pedir("DELETE", LIVRO + "/gabaritos/1-2", null).status()).isEqualTo(200);
    assertThat(d.get(LIVRO + "/gabaritos/1-2").status()).isEqualTo(404);
  }

  @Test
  void soASecretariaEADirecaoEnviamERemovem() {
    Cliente s = como(Cargo.SECRETARIA);
    ok(por(s, "/provas/1-2", "a.pdf", PDF));
    ok(por(s, "/gabaritos/1-2", "b.pdf", PDF));
    for (Cargo cargo : List.of(Cargo.COORDENACAO, Cargo.COORDENACAO_PROFESSOR, Cargo.PROFESSOR))
      for (String lugar : List.of("/pdf", "/provas/1-2", "/gabaritos/1-2")) {
        Cliente c = como(cargo);
        assertThat(por(c, lugar, "x.pdf", PDF).status()).as(cargo + lugar).isEqualTo(403);
        assertThat(c.pedir("DELETE", LIVRO + lugar, null).status()).isEqualTo(403);
      }
    assertThat(s.pedir("DELETE", LIVRO + "/gabaritos/1-2", null).status()).isEqualTo(200);
    // A direção não consegue dar essa permissão a outro cargo.
    assertThat(Permissoes.achar("materiais:pdf").orElseThrow().somente())
        .containsExactly(Cargo.SECRETARIA);
  }

  @Test
  void colecaoSemProvaNaoRecebeProva() {
    for (JsonNode l : ok(d.get("/api/livros"))) {
      if (!l.path("colecao").asString().equals("Pippa and Pop")) continue;
      String rota = "/api/livros/" + l.path("id").asLong() + "/provas/1";
      assertThat(d.enviar("PUT", rota, "arquivo", "a.pdf", PDF).status()).isEqualTo(404);
    }
    JsonNode opcoes = ok(d.get("/api/solicitacoes/opcoes")).path("livros");
    assertThat(
            opcoes
                .valueStream()
                .filter(l -> l.path("nome").asString().startsWith("Pippa"))
                .allMatch(l -> l.path("provas").isEmpty()))
        .isTrue();
  }

  @Test
  void salvarOLivroNaoPerdeOPdfEAProvaForaDoBoletimAindaSai() {
    // Um livro próprio: os da escola valem para todos os testes.
    JsonNode l = ok(d.get(LIVRO));
    Map<String, Object> e = new HashMap<>();
    for (String c :
        List.of(
            "nome",
            "colecao",
            "idioma",
            "nivel",
            "publico",
            "editora",
            "descricao",
            "paginas",
            "proximoId",
            "disponivel")) e.put(c, l.path(c));
    Map<String, Object> a = new HashMap<>();
    l.path("ativo").properties().forEach(x -> a.put(x.getKey(), x.getValue()));
    a.remove("versao");
    e.put("nome", "Livro de teste");
    e.put("avaliacao", a);
    e.put("ativar", true);
    String livro = "/api/livros/" + ok(d.pedir("POST", "/api/livros", e)).path("id").asLong();
    String prova = livro + "/provas/1-2";
    ok(d.enviar("PUT", livro + "/pdf", "arquivo", "livro.pdf", PDF));
    ok(d.enviar("PUT", prova, "arquivo", "a.pdf", PDF));
    a.put("unidadesPorProva", 4);
    JsonNode n = ok(d.pedir("PUT", livro, e));
    assertThat(n.path("ativo").path("unidadesPorProva").asInt()).isEqualTo(4);
    assertThat(n.path("pdf").path("nome").asString()).isEqualTo("livro.pdf");
    assertThat(n.path("provasPdf").propertyNames()).containsExactly("1-2");
    assertThat(d.enviar("PUT", prova, "arquivo", "b.pdf", PDF).status()).isEqualTo(404);
    assertThat(d.pedir("DELETE", prova, null).status()).isEqualTo(200);
  }

  @Test
  void professorAbreMasNaoEnviaNemRemove() {
    ok(por(d, "/pdf", "livro.pdf", PDF));
    Cliente p = como(Cargo.PROFESSOR);
    assertThat(p.baixar(LIVRO + "/pdf").body()).isEqualTo(PDF);
    assertThat(por(p, "/pdf", "x.pdf", PDF).status()).isEqualTo(403);
    assertThat(p.pedir("PATCH", LIVRO + "/pdf", Map.of("primeira", 2)).status()).isEqualTo(403);
    assertThat(p.pedir("DELETE", LIVRO + "/pdf", null).status()).isEqualTo(403);
    // Quem enviou, quem abriu e o que mudou ficam registrados.
    assertThat(contar("auditoria WHERE registro_tipo = 'livro' AND acao = 'CONSULTOU'"))
        .isEqualTo(1);
    assertThat(
            contar("auditoria WHERE registro_tipo = 'livro' AND campos::text LIKE '%livro.pdf%'"))
        .isEqualTo(2);
  }

  @Test
  void solicitacaoMostraSeOPdfJaEstaNoSistema() {
    ok(por(d, "/provas/1-2", "a.pdf", PDF));
    JsonNode l = ok(d.get("/api/solicitacoes/opcoes")).path("livros").path(0);
    assertThat(l.path("pdf").asBoolean()).isFalse();
    assertThat(l.path("provasComPdf").toString()).isEqualTo("[\"1-2\"]");
    assertThat(pedir("1-2").path("temPdf").asBoolean()).isTrue();
    assertThat(pedir("3-4").path("temPdf").asBoolean()).isFalse();
  }

  private JsonNode pedir(String prova) {
    Map<String, Object> s = new HashMap<>();
    s.put("tipo", "PROVA");
    s.put("setor", "SECRETARIA");
    s.put("livroId", 1);
    s.put("prova", prova);
    s.put("paginas", "");
    s.put("copias", 2);
    s.put("turmaId", null);
    s.put("assunto", "");
    s.put("detalhe", "");
    s.put("prazo", "");
    s.put("urgente", false);
    return ok(d.pedir("POST", "/api/solicitacoes", s));
  }

  @Test
  void entraNaCopiaDeSeguranca() {
    ok(por(d, "/pdf", "livro.pdf", PDF));
    JsonNode b = ok(d.pedir("POST", "/api/backups", null)).path("backups").path(0);
    assertThat(b.path("situacao").asString()).isEqualTo("CONCLUIDO");
    assertThat(b.path("tamanhoArquivos").asLong()).isPositive();
    assertThat(dono.sql("SELECT ausentes FROM backup").query(Integer.class).single()).isZero();
  }

  @Test
  void envioInterrompidoSaiDoDiscoDepoisDeUmDia() throws IOException {
    Path velho = Files.write(Banco.PASTA.resolve("velho.parcial"), new byte[] {1});
    Path novo = Files.write(Banco.PASTA.resolve("novo.parcial"), new byte[] {1});
    Files.setLastModifiedTime(velho, FileTime.from(Instant.now().minus(2, ChronoUnit.DAYS)));
    armazem.limparEsperas();
    assertThat(velho).doesNotExist();
    assertThat(novo).exists();
    Files.delete(novo);
  }
}
