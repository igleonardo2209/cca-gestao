package br.com.cca.gestao.arquivos.infra;

import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class FotosNoBanco {
  public record Guardada(long versao, String chave) {}

  private final JdbcClient banco;

  FotosNoBanco(JdbcClient banco) {
    this.banco = banco;
  }

  public Optional<Guardada> achar(String tipo, long id) {
    return banco
        .sql("SELECT versao, chave FROM foto WHERE dono_tipo = ? AND dono_id = ?")
        .params(tipo, id)
        .query(Guardada.class)
        .optional();
  }

  public Map<Long, Long> versoes(String tipo, Collection<Long> ids) {
    Map<Long, Long> l = new HashMap<>();
    if (ids.isEmpty()) return l;
    banco
        .sql("SELECT dono_id, versao FROM foto WHERE dono_tipo = :tipo AND dono_id IN (:ids)")
        .param("tipo", tipo)
        .param("ids", ids)
        .query(r -> {
          l.put(r.getLong(1), r.getLong(2));
        });
    return l;
  }

  public void gravar(String tipo, long id, long versao, String chave) {
    banco
        .sql(
            """
            INSERT INTO foto (dono_tipo, dono_id, versao, chave) VALUES (?, ?, ?, ?)
            ON CONFLICT (dono_tipo, dono_id)
            DO UPDATE SET versao = excluded.versao, chave = excluded.chave
            """)
        .params(tipo, id, versao, chave)
        .update();
  }

  public void apagar(String tipo, long id) {
    banco.sql("DELETE FROM foto WHERE dono_tipo = ? AND dono_id = ?").params(tipo, id).update();
  }
}
