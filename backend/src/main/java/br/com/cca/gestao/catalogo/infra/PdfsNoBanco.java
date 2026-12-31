package br.com.cca.gestao.catalogo.infra;

import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class PdfsNoBanco {
  /**
   * @param prova as unidades dela, como "1-2"; {@code null} no PDF do próprio livro
   * @param gabarito as respostas da prova, e não a prova
   * @param primeira em que folha do PDF está a página 1 do livro
   */
  public record Guardado(
      long livroId,
      String prova,
      boolean gabarito,
      String nome,
      int tamanho,
      int primeira,
      String chave) {}

  private static final String LER =
      "SELECT livro_id, prova, gabarito, nome, tamanho, primeira, chave FROM pdf_livro ";
  private static final String UM =
      "WHERE livro_id = ? AND prova IS NOT DISTINCT FROM ?::text AND gabarito = ?";

  private final JdbcClient banco;

  PdfsNoBanco(JdbcClient banco) {
    this.banco = banco;
  }

  public List<Guardado> todos() {
    return banco.sql(LER + "ORDER BY id").query(Guardado.class).list();
  }

  public List<Guardado> doLivro(long livroId) {
    return banco
        .sql(LER + "WHERE livro_id = ? ORDER BY id")
        .param(livroId)
        .query(Guardado.class)
        .list();
  }

  public Optional<Guardado> achar(long livroId, String prova, boolean gabarito) {
    return banco.sql(LER + UM).params(livroId, prova, gabarito).query(Guardado.class).optional();
  }

  public void criar(Guardado g) {
    banco
        .sql(
            """
            INSERT INTO pdf_livro (livro_id, prova, gabarito, nome, tamanho, primeira, chave)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """)
        .params(g.livroId, g.prova, g.gabarito, g.nome, g.tamanho, g.primeira, g.chave)
        .update();
  }

  public void numerar(long livroId, int primeira) {
    banco
        .sql("UPDATE pdf_livro SET primeira = ? WHERE livro_id = ? AND prova IS NULL")
        .params(primeira, livroId)
        .update();
  }

  public void apagar(long livroId, String prova, boolean gabarito) {
    banco.sql("DELETE FROM pdf_livro " + UM).params(livroId, prova, gabarito).update();
  }
}
