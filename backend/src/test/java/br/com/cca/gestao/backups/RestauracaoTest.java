package br.com.cca.gestao.backups;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.cca.gestao.apoio.Banco;
import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.backups.aplicacao.Ensaios;
import br.com.cca.gestao.backups.infra.Cofre;
import br.com.cca.gestao.compartilhado.Comando;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;

class RestauracaoTest extends ComTurma {
  private static final byte[] PDF = "%PDF-1.7 conteúdo do anexo".getBytes();

  @Autowired private Ensaios ensaios;
  @Autowired private Cofre cofre;
  @Autowired private List<Comando> comandos;
  @TempDir private Path pasta;
  private Cliente d;
  private long turma;
  private long aluno;
  private String chave;

  @BeforeEach
  void prepararECopiar() {
    d = como(Cargo.DIRECAO);
    turma = turma("Canadá", pessoa(Cargo.PROFESSOR, "rui"), "08:00", "09:00");
    aluno = aluno("Zulmira Fictícia", turma);
    var r = d.enviar("/api/arquivos", "arquivo", "aviso.pdf", PDF);
    chave =
        dono.sql("SELECT chave FROM arquivo WHERE id = ?")
            .param(r.corpo().path("id").asLong())
            .query(String.class)
            .single();
    assertThat(d.pedir("POST", "/api/backups", null).status()).isEqualTo(200);
  }

  @AfterEach
  void esvaziar() throws SQLException {
    em("cca_aberto", "DROP SCHEMA public CASCADE; CREATE SCHEMA public");
  }

  private static void em(String banco, String sql) throws SQLException {
    try (Connection c = Banco.PG.getDatabase("cca_dono", banco).getConnection();
        var s = c.createStatement()) {
      s.execute(sql);
    }
  }

  private static List<String> ler(String banco, String sql) throws SQLException {
    List<String> l = new ArrayList<>();
    try (Connection c = Banco.PG.getDatabase("cca_dono", banco).getConnection();
        var s = c.createStatement();
        var r = s.executeQuery(sql)) {
      while (r.next()) l.add(r.getString(1));
    }
    return l;
  }

  private static List<String> tabelas(String banco) throws SQLException {
    return ler(banco, "SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
  }

  private String nome() {
    return dono.sql("SELECT nome FROM backup ORDER BY id DESC LIMIT 1")
        .query(String.class)
        .single();
  }

  private String rodar(String... args) throws Exception {
    return comandos.stream()
        .filter(c -> c.nome().equals(args[0]))
        .findFirst()
        .orElseThrow()
        .executar(new DefaultApplicationArguments(args));
  }

  @Test
  void ensaioRestauraConfereEApaga() throws Exception {
    assertThat(ensaios.ensaiar()).isTrue();
    var painel = d.get("/api/backups").corpo();
    assertThat(painel.path("ultimoTeste").isNull()).isFalse();
    assertThat(painel.path("backups").path(0).path("testadoEm").isNull()).isFalse();
    assertThat(tabelas("cca_ensaio")).isEmpty();
    // O banco em uso não mudou.
    assertThat(contar("aluno")).isEqualTo(1);
    assertThat(contar("alerta_seguranca")).isZero();
  }

  @Test
  void ensaioAcusaCopiaEstragadaESemArquivo() throws Exception {
    Path banco = Banco.BACKUPS.resolve("banco").resolve(nome());
    byte[] bom = Files.readAllBytes(banco);
    byte[] ruim = bom.clone();
    ruim[ruim.length / 2] ^= 1;
    Files.write(banco, ruim);
    assertThat(ensaios.ensaiar()).isFalse();
    assertThat(contar("alerta_seguranca WHERE tipo = 'BACKUP_FALHOU'")).isEqualTo(1);
    assertThat(contar("backup WHERE testado_em IS NOT NULL")).isZero();
    assertThat(tabelas("cca_ensaio")).isEmpty();

    Files.write(banco, bom);
    Files.delete(cofre.doArquivo(chave));
    assertThat(ensaios.ensaiar()).isFalse();
    assertThat(contar("backup WHERE testado_em IS NOT NULL")).isZero();
  }

  @Test
  void aAplicacaoNaoEntraNoBancoDeEnsaio() {
    assertThatThrownBy(() ->
            DriverManager.getConnection(
                "jdbc:postgresql://localhost:" + Banco.PG.getPort() + "/cca_ensaio",
                "cca_app",
                "x"))
        .hasMessageContaining("permission denied");
  }

  @Test
  void abreACopiaAoLadoEDizQuemAnonimizarDeNovo() throws Exception {
    // Depois da cópia: um aluno é anonimizado e outro entra.
    dono.sql("UPDATE aluno SET anonimizado = true, nome = 'Anonimizado' WHERE id = ?")
        .param(aluno)
        .update();
    aluno("Beto Fictício", turma);

    String r = rodar("abrir-backup", "--banco=cca_aberto", "--pasta=" + pasta);
    assertThat(r)
        .contains("não voltaram: []")
        .contains("alunos: [" + aluno + "]")
        .contains("responsáveis: []");
    assertThat(ler("cca_aberto", "SELECT nome FROM aluno")).containsExactly("Zulmira Fictícia");
    // Os arquivos ficam como o servidor os lê, e a aplicação enxerga o banco aberto.
    assertThat(Files.readAllBytes(pasta.resolve(chave.substring(0, 2)).resolve(chave)))
        .isEqualTo(Files.readAllBytes(Banco.PASTA.resolve(chave.substring(0, 2)).resolve(chave)));
    assertThat(
            ler(
                "cca_aberto",
                "SELECT has_table_privilege('cca_app', 'aluno', 'UPDATE')::text"
                    + " || has_table_privilege('cca_app', 'auditoria', 'UPDATE')"))
        .containsExactly("truefalse");
    assertThat(contar("aluno")).isEqualTo(2);

    // Já tem algo dentro: não sobrescreve nem o banco nem a pasta.
    assertThatThrownBy(() -> rodar("abrir-backup", "--banco=cca_aberto", "--pasta=" + pasta))
        .hasMessageContaining("vazia");
    assertThatThrownBy(
            () -> rodar("abrir-backup", "--banco=cca_aberto", "--pasta=" + pasta.resolve("outra")))
        .hasMessageContaining("vazio");
  }

  @Test
  void anexoPerdidoNaoImpedeOResto() throws Exception {
    Files.delete(cofre.doArquivo(chave));
    assertThat(rodar("abrir-backup", "--banco=cca_aberto", "--pasta=" + pasta))
        .contains("não voltaram: [" + chave + "]");
    assertThat(ler("cca_aberto", "SELECT nome FROM aluno")).containsExactly("Zulmira Fictícia");
  }

  @Test
  void oBancoEmUsoNuncaEDestino() {
    assertThatThrownBy(
            () -> rodar("abrir-backup", "--banco=cca", "--pasta=" + pasta.resolve("nova")))
        .isInstanceOf(IllegalArgumentException.class);
    assertThat(contar("aluno")).isEqualTo(1);
  }
}
