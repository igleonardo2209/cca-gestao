package br.com.cca.gestao.backups.aplicacao;

import br.com.cca.gestao.backups.infra.Cofre;
import br.com.cca.gestao.backups.infra.Postgres;
import java.io.DataInputStream;
import java.io.IOException;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Abre uma cópia em outro banco e confere. O banco em uso nunca é destino. */
@Component
class Restaurador {
  private static final int MAIOR_CONTEUDO = 256 << 20;

  private final Postgres postgres;
  private final Cofre cofre;
  private final JsonMapper json;

  Restaurador(Postgres postgres, Cofre cofre, JsonMapper json) {
    this.postgres = postgres;
    this.cofre = cofre;
    this.json = json;
  }

  /** No banco de ensaio, que fica vazio antes e depois. */
  void ensaiar(String nome) throws IOException, SQLException {
    String ensaio = postgres.ensaio();
    esvaziar(ensaio);
    try {
      Conteudo c = restaurar(nome, ensaio);
      for (String chave : dentro(c))
        if (!cofre.abre(chave)) throw new IOException("arquivo que não abre na cópia: " + chave);
    } finally {
      esvaziar(ensaio);
    }
  }

  /** Num banco vazio, à escolha de quem opera o servidor. */
  Conteudo restaurar(String nome, String banco) throws IOException, SQLException {
    postgres.exigirOutro(banco);
    try (Connection c = postgres.conectar(banco);
        Statement s = c.createStatement()) {
      if (!Copiador.linhas(s).isEmpty())
        throw new IOException("o banco de destino precisa estar vazio");
    }
    Conteudo conteudo;
    try (DataInputStream d = new DataInputStream(cofre.abrir(nome))) {
      conteudo = conteudo(d);
      postgres.restaurar(banco, d);
    }
    try (Connection c = postgres.conectar(banco);
        Statement s = c.createStatement()) {
      if (!Copiador.estrutura(s).equals(conteudo.estrutura())
          || !Copiador.linhas(s).equals(conteudo.linhas()))
        throw new IOException("o banco restaurado é diferente do copiado");
    }
    return conteudo;
  }

  Conteudo conteudo(String nome) throws IOException {
    try (DataInputStream d = new DataInputStream(cofre.abrir(nome))) {
      return conteudo(d);
    }
  }

  private Conteudo conteudo(DataInputStream d) throws IOException {
    int tamanho = d.readInt();
    if (tamanho < 0 || tamanho > MAIOR_CONTEUDO) throw new IOException("cópia sem conteúdo");
    return json.readValue(d.readNBytes(tamanho), Conteudo.class);
  }

  static Set<String> dentro(Conteudo c) {
    Set<String> l = new HashSet<>(c.arquivos());
    l.removeAll(new HashSet<>(c.fora()));
    return l;
  }

  /** Quem foi anonimizado depois da cópia volta com os dados nela, e precisa ser refeito. */
  List<Long> aRefazer(String tabela, String banco) throws SQLException {
    try (Connection a = postgres.conectar();
        Statement emUso = a.createStatement();
        Connection b = postgres.conectar(banco);
        Statement copia = b.createStatement()) {
      Set<Long> feitos =
          new HashSet<>(Copiador.numeros(emUso, "SELECT id FROM " + tabela + " WHERE anonimizado"));
      return Copiador.numeros(
              copia, "SELECT id FROM " + tabela + " WHERE NOT anonimizado ORDER BY id")
          .stream()
          .filter(feitos::contains)
          .toList();
    }
  }

  private void esvaziar(String banco) throws SQLException {
    postgres.exigirOutro(banco);
    try (Connection c = postgres.conectar(banco);
        Statement s = c.createStatement()) {
      s.execute("DROP SCHEMA IF EXISTS public CASCADE");
      s.execute("CREATE SCHEMA public");
    }
  }
}
