package br.com.cca.gestao.apoio;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.SQLException;
import org.springframework.boot.test.util.TestPropertyValues;
import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ConfigurableApplicationContext;

/**
 * PostgreSQL de verdade, com os mesmos dois usuários da produção: um cria a estrutura, o outro só
 * usa.
 */
public class Banco implements ApplicationContextInitializer<ConfigurableApplicationContext> {
  public static final EmbeddedPostgres PG = iniciar();
  public static final Path PASTA = pasta("arquivos-de-teste");
  public static final Path BACKUPS = pasta("backups-de-teste");

  private static Path pasta(String nome) {
    try {
      return Files.createTempDirectory(Path.of("target"), nome).toAbsolutePath();
    } catch (IOException e) {
      throw new IllegalStateException(e);
    }
  }

  private static EmbeddedPostgres iniciar() {
    try {
      EmbeddedPostgres pg = EmbeddedPostgres.start();
      try (Connection c = pg.getPostgresDatabase().getConnection();
          var s = c.createStatement()) {
        s.execute("CREATE ROLE cca_dono LOGIN PASSWORD 'x'");
        s.execute("CREATE ROLE cca_app LOGIN PASSWORD 'x'");
        for (String b : new String[] {"cca", "cca_ensaio", "cca_aberto"}) {
          s.execute("CREATE DATABASE " + b + " OWNER cca_dono");
          s.execute("REVOKE ALL ON DATABASE " + b + " FROM PUBLIC");
        }
        s.execute("GRANT CONNECT ON DATABASE cca TO cca_app");
      }
      return pg;
    } catch (IOException | SQLException e) {
      throw new IllegalStateException(e);
    }
  }

  @Override
  public void initialize(ConfigurableApplicationContext contexto) {
    TestPropertyValues.of(
            "CCA_BANCO_URL=jdbc:postgresql://localhost:" + PG.getPort() + "/cca",
            "CCA_BANCO_USUARIO=cca_app",
            "CCA_BANCO_SENHA=x",
            "CCA_MIGRACAO_USUARIO=cca_dono",
            "CCA_MIGRACAO_SENHA=x",
            "CCA_CHAVE=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
            "CCA_ARQUIVOS=" + PASTA,
            "CCA_BACKUPS=" + BACKUPS,
            "CCA_ANTIVIRUS=localhost:" + AntivirusDeTeste.PORTA,
            // O gerador do contrato só liga no teste dele: as rotas dele não são do sistema.
            "springdoc.api-docs.enabled=${contrato:false}",
            // O teste de carga usa os limites de verdade.
            "cca.limite-rede=${limite.rede:100000}",
            "cca.limite-pessoa=${limite.pessoa:100000}")
        .applyTo(contexto);
  }
}
