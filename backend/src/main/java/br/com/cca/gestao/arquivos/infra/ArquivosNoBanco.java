package br.com.cca.gestao.arquivos.infra;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class ArquivosNoBanco {
  /**
   * @param donoTipo {@code null}, como o {@code donoId}, enquanto nenhum registro o usa
   */
  public record Guardado(
      long id,
      String chave,
      String nome,
      int tamanho,
      long usuarioId,
      String donoTipo,
      Long donoId) {
    public boolean solto() {
      return donoTipo == null;
    }

    public boolean de(String tipo, long dono) {
      return tipo.equals(donoTipo) && donoId == dono;
    }
  }

  private static final String LER =
      "SELECT id, chave, nome, tamanho, usuario_id, dono_tipo, dono_id FROM arquivo ";

  private final JdbcClient banco;

  ArquivosNoBanco(JdbcClient banco) {
    this.banco = banco;
  }

  public long criar(String chave, String nome, int tamanho, long usuarioId) {
    return banco
        .sql(
            """
            INSERT INTO arquivo (chave, nome, tamanho, usuario_id, solto_em)
            VALUES (?, ?, ?, ?, now()) RETURNING id
            """)
        .params(chave, nome, tamanho, usuarioId)
        .query(Long.class)
        .single();
  }

  public long soltosDe(long usuarioId) {
    return banco
        .sql("SELECT count(*) FROM arquivo WHERE usuario_id = ? AND solto_em IS NOT NULL")
        .param(usuarioId)
        .query(Long.class)
        .single();
  }

  public Optional<Guardado> achar(long id) {
    return banco.sql(LER + "WHERE id = ?").param(id).query(Guardado.class).optional();
  }

  public List<Guardado> de(String tipo, Collection<Long> donos) {
    if (donos.isEmpty()) return List.of();
    return banco
        .sql(LER + "WHERE dono_tipo = :tipo AND dono_id IN (:donos) ORDER BY id")
        .param("tipo", tipo)
        .param("donos", donos)
        .query(Guardado.class)
        .list();
  }

  /** Os do registro e os pedidos, parados até a gravação terminar. */
  public List<Guardado> travar(String tipo, long dono, Collection<Long> ids) {
    return banco
        .sql(
            LER
                + """
                WHERE (dono_tipo = :tipo AND dono_id = :dono) OR id IN (:ids)
                ORDER BY id FOR UPDATE
                """)
        .param("tipo", tipo)
        .param("dono", dono)
        // Lista vazia não é aceita no IN, e nenhum arquivo tem o número zero.
        .param("ids", ids.isEmpty() ? List.of(0L) : ids)
        .query(Guardado.class)
        .list();
  }

  public void ligar(long id, String tipo, long dono) {
    banco
        .sql("UPDATE arquivo SET dono_tipo = ?, dono_id = ?, solto_em = NULL WHERE id = ?")
        .params(tipo, dono, id)
        .update();
  }

  public void soltar(long id) {
    banco
        .sql("UPDATE arquivo SET dono_tipo = NULL, dono_id = NULL, solto_em = now() WHERE id = ?")
        .param(id)
        .update();
  }

  public List<String> apagarDe(String tipo, Collection<Long> donos) {
    if (donos.isEmpty()) return List.of();
    return banco
        .sql("DELETE FROM arquivo WHERE dono_tipo = :tipo AND dono_id IN (:donos) RETURNING chave")
        .param("tipo", tipo)
        .param("donos", donos)
        .query(String.class)
        .list();
  }

  /** Devolve as chaves, para o conteúdo sair do disco. */
  public List<String> apagarSoltos() {
    return banco
        .sql("DELETE FROM arquivo WHERE solto_em < now() - interval '1 day' RETURNING chave")
        .query(String.class)
        .list();
  }
}
