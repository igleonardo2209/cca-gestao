package br.com.cca.gestao.acesso.infra;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Senhas antigas e códigos de reserva, sempre como resumo. */
@Repository
public class Credenciais {
  private final JdbcClient banco;

  Credenciais(JdbcClient banco) {
    this.banco = banco;
  }

  public void guardarSenhaAntiga(long usuarioId, String hash) {
    banco
        .sql("INSERT INTO senha_historico (usuario_id, senha_hash) VALUES (?, ?)")
        .params(usuarioId, hash)
        .update();
  }

  public List<String> senhasAntigas(long usuarioId, int quantas) {
    return banco
        .sql("SELECT senha_hash FROM senha_historico WHERE usuario_id = ? ORDER BY id DESC LIMIT ?")
        .params(usuarioId, quantas)
        .query(String.class)
        .list();
  }

  public void trocarReservas(long usuarioId, List<String> hashes) {
    banco.sql("DELETE FROM codigo_reserva WHERE usuario_id = ?").param(usuarioId).update();
    for (String h : hashes)
      banco
          .sql("INSERT INTO codigo_reserva (usuario_id, codigo_hash) VALUES (?, ?)")
          .params(usuarioId, h)
          .update();
  }

  /** Cada código vale uma vez. */
  public boolean gastarReserva(long usuarioId, String hash) {
    return banco
            .sql("DELETE FROM codigo_reserva WHERE usuario_id = ? AND codigo_hash = ?")
            .params(usuarioId, hash)
            .update()
        > 0;
  }

  public int reservas(long usuarioId) {
    return banco
        .sql("SELECT count(*) FROM codigo_reserva WHERE usuario_id = ?")
        .param(usuarioId)
        .query(Integer.class)
        .single();
  }
}
