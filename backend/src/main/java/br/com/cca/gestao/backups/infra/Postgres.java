package br.com.cca.gestao.backups.infra;

import br.com.cca.gestao.compartilhado.erro.Falha;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * As ferramentas do próprio PostgreSQL. Usa o dono do banco, que enxerga tudo; a senha vai pelo
 * ambiente do programa, porque os argumentos aparecem para qualquer usuário da máquina.
 */
@Component
public class Postgres {
  /** Uma cópia ou um ensaio por vez, mesmo com dois servidores ligados. */
  private static final int VEZ = 7002;

  private final String host;
  private final int porta;
  private final String nome;
  private final String usuario;
  private final String senha;
  private final String programas;

  Postgres(
      @Value("${CCA_BANCO_URL}") String url,
      @Value("${spring.flyway.user}") String usuario,
      @Value("${spring.flyway.password}") String senha,
      @Value("${cca.postgres-programas}") String programas) {
    URI u = URI.create(url.substring("jdbc:".length()));
    this.host = u.getHost();
    this.porta = u.getPort() < 0 ? 5432 : u.getPort();
    this.nome = u.getPath().substring(1);
    this.usuario = usuario;
    this.senha = senha;
    this.programas = programas;
  }

  public Connection conectar() throws SQLException {
    return conectar(nome);
  }

  public Connection conectar(String banco) throws SQLException {
    return DriverManager.getConnection(
        "jdbc:postgresql://" + host + ":" + porta + "/" + banco + "?logServerErrorDetail=false",
        usuario,
        senha);
  }

  /** A vez dura enquanto a conexão estiver aberta, mesmo que o servidor caia no meio. */
  public Connection reservar() throws SQLException {
    Connection c = conectar();
    try (Statement s = c.createStatement();
        ResultSet r = s.executeQuery("SELECT pg_try_advisory_lock(" + VEZ + ")")) {
      r.next();
      if (r.getBoolean(1)) return c;
    } catch (SQLException e) {
      c.close();
      throw e;
    }
    c.close();
    throw new Falha(409, "backup_em_andamento");
  }

  /** Onde os ensaios acontecem. Criado junto com o principal, e a aplicação não entra nele. */
  public String ensaio() {
    return nome + "_ensaio";
  }

  public void exigirOutro(String banco) {
    if (banco.equals(nome) || !banco.matches("[a-z][a-z0-9_]*"))
      throw new IllegalArgumentException("O banco em uso não pode ser o destino.");
  }

  /** Tudo ou nada: o primeiro erro desfaz. */
  public void restaurar(String banco, InputStream de) throws IOException {
    exigirOutro(banco);
    Process p = ligar("pg_restore", banco, "--no-password", "--no-owner", "--single-transaction");
    CompletableFuture<String> erro = CompletableFuture.supplyAsync(() -> ler(p.getErrorStream()));
    try {
      OutputStream para = p.getOutputStream();
      byte[] b = new byte[1 << 16];
      boolean aberto = true;
      // Se o programa parar antes, a cópia ainda é lida até o fim: é o que prova que está inteira.
      for (int n; (n = de.read(b)) >= 0; ) {
        if (aberto) aberto = escrever(para, b, n);
      }
      try {
        para.close();
      } catch (IOException e) {
        // já terminou; o código de saída diz por quê
      }
      terminar(p, "pg_restore", erro);
    } finally {
      p.destroyForcibly();
    }
  }

  private static boolean escrever(OutputStream para, byte[] b, int n) {
    try {
      para.write(b, 0, n);
      return true;
    } catch (IOException e) {
      return false; // o programa já terminou; o código de saída diz por quê
    }
  }

  /**
   * @param retrato o instante exato que a cópia mostra, exportado por uma transação ainda aberta
   */
  public void copiar(String retrato, OutputStream para) throws IOException {
    Process p = ligar("pg_dump", nome, "--format=custom", "--no-password", "--snapshot=" + retrato);
    CompletableFuture<String> erro = CompletableFuture.supplyAsync(() -> ler(p.getErrorStream()));
    try (InputStream saida = p.getInputStream()) {
      saida.transferTo(para);
      terminar(p, "pg_dump", erro);
    } finally {
      p.destroyForcibly();
    }
  }

  private Process ligar(String programa, String banco, String... opcoes) throws IOException {
    List<String> c = new ArrayList<>();
    c.add(programas.isEmpty() ? programa : Path.of(programas, programa).toString());
    c.addAll(List.of("-h", host, "-p", "" + porta, "-U", usuario, "-d", banco));
    c.addAll(List.of(opcoes));
    ProcessBuilder b = new ProcessBuilder(c);
    // Só o necessário: as outras chaves do servidor não passam para o programa.
    String caminho = b.environment().get("PATH");
    b.environment().clear();
    if (caminho != null) b.environment().put("PATH", caminho);
    b.environment().put("PGPASSWORD", senha);
    b.environment().put("LC_ALL", "C.UTF-8");
    return b.start();
  }

  private static void terminar(Process p, String programa, CompletableFuture<String> erro)
      throws IOException {
    try {
      int codigo = p.waitFor();
      if (codigo != 0)
        throw new IOException(programa + " terminou com " + codigo + ": " + erro.join());
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new IOException(programa + " interrompido", e);
    }
  }

  /** Só a primeira linha: as seguintes podem repetir o conteúdo de uma tabela. */
  private static String ler(InputStream erro) {
    try {
      return new String(erro.readAllBytes(), StandardCharsets.UTF_8).lines().findFirst().orElse("");
    } catch (IOException e) {
      return "";
    }
  }
}
