package br.com.cca.gestao.backups.aplicacao;

import br.com.cca.gestao.arquivos.aplicacao.ArquivosGuardados;
import br.com.cca.gestao.backups.infra.Cofre;
import br.com.cca.gestao.backups.infra.Postgres;
import br.com.cca.gestao.compartilhado.erro.Falha;
import java.io.DataOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Faz uma cópia do banco e dos arquivos, todos do mesmo instante. */
@Component
class Copiador {
  /** Um backup por vez, mesmo com dois servidores ligados. */
  private static final int VEZ = 7002;

  record Feita(Cofre.Copia banco, long tamanhoArquivos, List<String> ausentes) {}

  private final Postgres postgres;
  private final Cofre cofre;
  private final ArquivosGuardados arquivos;
  private final JsonMapper json;

  Copiador(Postgres postgres, Cofre cofre, ArquivosGuardados arquivos, JsonMapper json) {
    this.postgres = postgres;
    this.cofre = cofre;
    this.arquivos = arquivos;
    this.json = json;
  }

  Feita copiar(String nome, Instant inicio) throws IOException, SQLException {
    try (Connection c = postgres.conectar();
        Statement s = c.createStatement()) {
      if (!um(s, "SELECT pg_try_advisory_lock(" + VEZ + ")").equals("t"))
        throw new Falha(409, "backup_em_andamento");
      // Enquanto esta transação estiver aberta, a cópia vê o banco parado neste instante.
      s.execute("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
      String retrato = um(s, "SELECT pg_export_snapshot()");
      List<String> emUso = lista(s, ArquivosGuardados.CHAVES + " ORDER BY chave");
      List<String> ausentes = new ArrayList<>();
      List<String> fora = new ArrayList<>();
      long tamanho = 0;
      for (String chave : emUso) {
        Path destino = cofre.doArquivo(chave);
        if (Files.exists(destino) || arquivos.copiar(chave, destino))
          tamanho += Files.size(destino);
        else {
          fora.add(chave);
          // Apagado por alguém enquanto a cópia andava não é problema.
          if (arquivos.emUso(chave)) ausentes.add(chave);
        }
      }
      byte[] conteudo =
          json.writeValueAsBytes(new Conteudo(inicio, estrutura(s), linhas(s), emUso, fora));
      Cofre.Copia feita =
          cofre.guardar(
              nome,
              para -> {
                DataOutputStream d = new DataOutputStream(para);
                d.writeInt(conteudo.length);
                d.write(conteudo);
                postgres.copiar(retrato, d);
              });
      return new Feita(feita, tamanho, ausentes);
    }
  }

  static String estrutura(Statement s) throws SQLException {
    return um(
        s,
        "SELECT version FROM flyway_schema_history WHERE version IS NOT NULL AND success"
            + " ORDER BY installed_rank DESC LIMIT 1");
  }

  static Map<String, Long> linhas(Statement s) throws SQLException {
    Map<String, Long> l = new TreeMap<>();
    for (String t :
        lista(s, "SELECT quote_ident(tablename) FROM pg_tables WHERE schemaname = 'public'"))
      l.put(t, Long.valueOf(um(s, "SELECT count(*) FROM public." + t)));
    return l;
  }

  private static String um(Statement s, String sql) throws SQLException {
    return lista(s, sql).getFirst();
  }

  private static List<String> lista(Statement s, String sql) throws SQLException {
    List<String> l = new ArrayList<>();
    try (ResultSet r = s.executeQuery(sql)) {
      while (r.next()) l.add(r.getString(1));
    }
    return l;
  }
}
