package br.com.cca.gestao.compartilhado.historico;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Uma mudança por vez em alunos, turmas, livros e professores. As regras envolvem vários deles:
 * conferir uma turma enquanto outra pessoa muda o professor daria uma resposta velha.
 */
@Component
public class Fila {
  private static final int CADASTROS = 7001;
  private final JdbcClient banco;

  Fila(JdbcClient banco) {
    this.banco = banco;
  }

  /** Antes de ler o que vai ser conferido. A vez termina junto com a transação. */
  @Transactional(propagation = Propagation.MANDATORY)
  public void entrar() {
    banco
        .sql("SELECT 1 FROM pg_advisory_xact_lock(?)")
        .param(CADASTROS)
        .query(Integer.class)
        .single();
  }
}
