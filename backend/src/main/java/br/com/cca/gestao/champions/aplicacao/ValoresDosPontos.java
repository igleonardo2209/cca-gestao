package br.com.cca.gestao.champions.aplicacao;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Quanto vale hoje cada forma de pontuar que o sistema lança sozinho. */
@Service
@Transactional(readOnly = true)
public class ValoresDosPontos {
  public enum Origem {
    PRESENCA,
    VENCEDOR,
    THEMATIC
  }

  private final JdbcClient banco;

  ValoresDosPontos(JdbcClient banco) {
    this.banco = banco;
  }

  public int de(Origem origem) {
    return banco
        .sql("SELECT pontos FROM criterio_champions WHERE origem = ?")
        .param(origem.name())
        .query(Integer.class)
        .single();
  }
}
