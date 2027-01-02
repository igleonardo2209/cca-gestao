package br.com.cca.gestao.compartilhado.privacidade;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Monta uma seção direto do banco: cada coluna da consulta é uma coluna da tabela. */
@Component
public class Secoes {
  private final JdbcClient banco;

  Secoes(JdbcClient banco) {
    this.banco = banco;
  }

  /**
   * @param colunas separadas por espaço, na ordem da consulta
   * @param sql com {@code :id} no lugar do titular
   */
  public Secao ler(String nome, String colunas, String sql, long id) {
    List<String> c = List.of(colunas.split(" "));
    return new Secao(
        nome, c, banco.sql(sql).param("id", id).query((r, n) -> linha(r, c.size())).list());
  }

  private static List<Object> linha(ResultSet r, int colunas) throws SQLException {
    List<Object> l = new ArrayList<>();
    for (int i = 1; i <= colunas; i++) l.add(valor(r.getObject(i)));
    return l;
  }

  private static Object valor(Object v) {
    if (v instanceof Date d) return d.toLocalDate();
    if (v instanceof BigDecimal d) return new BigDecimal(d.stripTrailingZeros().toPlainString());
    return v;
  }
}
