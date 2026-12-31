package br.com.cca.gestao.apoio;

import br.com.cca.gestao.Aplicacao;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.sql.SQLException;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;

/**
 * O servidor de verdade com um banco descartável e uma pessoa fictícia de cada cargo, para as telas
 * oficiais serem testadas com ele. Some ao desligar. Com -Dcarga=true, já nasce com uma escola do
 * maior tamanho previsto, para medir a resposta com muita gente.
 */
public final class ServidorDeEnsaio {
  private ServidorDeEnsaio() {}

  public static void main(String[] args) throws SQLException {
    new SpringApplicationBuilder(Aplicacao.class).initializers(new Banco()).run(args);
    JdbcClient dono = JdbcClient.create(Banco.PG.getDatabase("postgres", "cca"));
    String hash = new Argon2PasswordEncoder(16, 32, 1, 19_456, 2).encode(ComServidor.SENHA);
    for (Cargo c : Cargo.values()) {
      String nome = c.name().toLowerCase();
      long id =
          dono.sql(
                  """
                  INSERT INTO colaborador (codigo, tipo, nome, admissao, cargo, idiomas)
                  VALUES (?, ?, ?, '2020-02-03', ?, string_to_array(?, ',')) RETURNING id
                  """)
              .params(
                  "T" + c.ordinal(),
                  c.daAula() ? "PROFESSOR" : c == Cargo.PAINEL ? "PAINEL" : "FUNCIONARIO",
                  "Teste " + nome,
                  c == Cargo.ADMINISTRADOR ? "OUTRO" : c.name(),
                  c.daAula() ? "Inglês,Espanhol" : "")
              .query(Long.class)
              .single();
      dono.sql(
              """
              INSERT INTO usuario (colaborador_id, cargo, email, usuario, senha_hash, senha_desde, provisoria,
                preferencias)
              VALUES (?, ?, ?, ?, ?, now(), false,
                '{"idioma":"pt-BR","tema":"claro","tamanhoTexto":100,"menuRecolhido":false,"tutorialVisto":true}')
              """)
          .params(
              id,
              c.name(),
              c == Cargo.PAINEL ? null : nome + "@teste.local",
              c == Cargo.PAINEL ? nome : null,
              hash)
          .update();
    }
    if (Boolean.getBoolean("carga")) {
      var carga = new ResourceDatabasePopulator(new ClassPathResource("carga.sql"));
      carga.setSqlScriptEncoding("UTF-8");
      carga.execute(Banco.PG.getDatabase("postgres", "cca"));
    }
    System.out.println("ENSAIO PRONTO");
  }
}
