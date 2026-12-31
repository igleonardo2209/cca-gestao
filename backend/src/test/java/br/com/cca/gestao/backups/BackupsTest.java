package br.com.cca.gestao.backups;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Banco;
import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.backups.infra.Cofre;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.Cifra;
import br.com.cca.gestao.compartilhado.seguranca.EntradaCifrada;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.sql.SQLException;
import java.util.HexFormat;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class BackupsTest extends ComTurma {
  private static final String ROTA = "/api/backups";
  private static final byte[] PDF = "%PDF-1.7 conteúdo do anexo".getBytes(StandardCharsets.UTF_8);

  @Autowired private Cofre cofre;
  @Autowired private Cifra cifra;
  private final JsonMapper json = JsonMapper.shared();
  private Cliente d;

  @BeforeEach
  void entrarNaDirecao() {
    d = como(Cargo.DIRECAO);
  }

  private String anexo() {
    var r = d.enviar("/api/arquivos", "arquivo", "aviso.pdf", PDF);
    assertThat(r.status()).isEqualTo(200);
    return dono.sql("SELECT chave FROM arquivo WHERE id = ?")
        .param(r.corpo().path("id").asLong())
        .query(String.class)
        .single();
  }

  private static Path noServidor(String chave) {
    return Banco.PASTA.resolve(chave.substring(0, 2)).resolve(chave);
  }

  private String nome() {
    return dono.sql("SELECT nome FROM backup ORDER BY id DESC LIMIT 1")
        .query(String.class)
        .single();
  }

  private static void administrador(String sql) throws SQLException {
    try (var c = Banco.PG.getDatabase("postgres", "cca").getConnection();
        var s = c.createStatement()) {
      s.execute(sql);
    }
  }

  private static List<Path> naPastaDoBanco() throws IOException {
    try (Stream<Path> s = Files.list(Banco.BACKUPS.resolve("banco"))) {
      return s.toList();
    }
  }

  @Test
  void copiaBancoEArquivosCifradosEConferidos() throws Exception {
    aluno("Zulmira Fictícia", turma("Canadá", pessoa(Cargo.PROFESSOR, "rui"), "08:00", "09:00"));
    String chave = anexo();

    var r = d.pedir("POST", ROTA, null);
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    JsonNode b = r.corpo().path("backups").path(0);
    assertThat(b.path("tipo").asString()).isEqualTo("MANUAL");
    assertThat(b.path("situacao").asString()).isEqualTo("CONCLUIDO");
    assertThat(b.path("testadoEm").isNull()).isTrue();
    assertThat(r.corpo().path("ultimo").asString()).isEqualTo(b.path("fim").asString());

    // O hash e os tamanhos mostrados são os do que está no disco.
    byte[] guardado = Files.readAllBytes(Banco.BACKUPS.resolve("banco").resolve(nome()));
    assertThat(b.path("hash").asString())
        .isEqualTo(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(guardado)));
    assertThat(b.path("tamanhoBanco").asLong()).isEqualTo(guardado.length);
    assertThat(b.path("tamanhoArquivos").asLong()).isEqualTo(Files.size(noServidor(chave)));

    // Nada legível: nem o nome do aluno, nem as marcas do formato do banco.
    String cru = new String(guardado, StandardCharsets.ISO_8859_1);
    assertThat(cru).doesNotContain("Zulmira").doesNotContain("PGDMP").doesNotContain("flyway");

    try (InputStream i = cofre.abrir(nome())) {
      DataInputStream dados = new DataInputStream(i);
      JsonNode c = json.readTree(dados.readNBytes(dados.readInt()));
      assertThat(c.path("linhas").path("aluno").asLong()).isEqualTo(1);
      assertThat(c.path("arquivos").path(0).asString()).isEqualTo(chave);
      assertThat(c.path("fora")).isEmpty();
      assertThat(new String(dados.readNBytes(5), StandardCharsets.US_ASCII)).isEqualTo("PGDMP");
    }
    assertThat(
            EntradaCifrada.abrir(cofre.doArquivo(chave), cifra, "arquivo:" + chave).readAllBytes())
        .isEqualTo(PDF);
    assertThat(naPastaDoBanco()).noneMatch(p -> p.toString().endsWith(".parcial"));
    assertThat(contar("auditoria WHERE registro_tipo = 'backup'")).isEqualTo(1);
  }

  @Test
  void arquivoSumidoOuEstragadoAparecePorAlerta() throws IOException {
    String some = anexo();
    String estraga = anexo();
    Files.delete(noServidor(some));
    Files.write(noServidor(estraga), new byte[] {1});

    assertThat(d.pedir("POST", ROTA, null).status()).isEqualTo(200);
    assertThat(dono.sql("SELECT ausentes FROM backup").query(Integer.class).single()).isEqualTo(2);
    assertThat(Files.exists(cofre.doArquivo(estraga))).isFalse();
    assertThat(contar("alerta_seguranca WHERE tipo = 'BACKUP_FALHOU'")).isEqualTo(1);
    // O alerta aparece na tela com o dia.
    var tela = d.get("/api/seguranca");
    assertThat(tela.status()).as("" + tela.corpo()).isEqualTo(200);
    assertThat(tela.corpo().toString()).contains("\"data\":\"");
  }

  @Test
  void falhaFicaRegistradaENaoDeixaPedaco() throws Exception {
    int antes = naPastaDoBanco().size();
    // Sem permissão de ler uma tabela, o programa de cópia para no meio.
    administrador("CREATE SCHEMA alheio; CREATE TABLE alheio.x (y int)");
    try {
      var r = d.pedir("POST", ROTA, null);
      assertThat(r.status()).isEqualTo(503);
      assertThat(r.codigo()).isEqualTo("backup_falhou");
    } finally {
      administrador("DROP SCHEMA alheio CASCADE");
    }
    assertThat(contar("backup WHERE situacao = 'FALHOU' AND hash IS NULL")).isEqualTo(1);
    assertThat(contar("alerta_seguranca WHERE tipo = 'BACKUP_FALHOU'")).isEqualTo(1);
    assertThat(naPastaDoBanco()).hasSize(antes);
    assertThat(d.get(ROTA).corpo().path("ultimo").isNull()).isTrue();
  }

  @Test
  void umPorVezESoADirecao() throws Exception {
    try (var c = Banco.PG.getDatabase("postgres", "cca").getConnection();
        var s = c.createStatement()) {
      s.execute("SELECT pg_advisory_lock(7002)");
      var r = d.pedir("POST", ROTA, null);
      assertThat(r.status()).isEqualTo(409);
      assertThat(r.codigo()).isEqualTo("backup_em_andamento");
    }
    assertThat(contar("backup")).isZero();
    for (Cargo cargo : Cargo.values()) {
      if (cargo == Cargo.DIRECAO) continue;
      Cliente c = como(cargo);
      assertThat(c.get(ROTA).status()).as("" + cargo).isEqualTo(403);
      assertThat(c.pedir("POST", ROTA, null).status()).as("" + cargo).isEqualTo(403);
    }
  }
}
