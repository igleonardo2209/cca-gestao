package br.com.cca.gestao.monitoramento.dominio;

import br.com.cca.gestao.compartilhado.erro.Falha;
import java.io.IOException;
import java.sql.SQLException;
import java.util.concurrent.TimeoutException;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.transaction.CannotCreateTransactionException;

/** O motivo provável. A tela tem, para cada um, a explicação e o passo a passo da solução. */
public enum Causa {
  /** Defeito em uma tela. */
  TELA,
  /** A pessoa estava com uma versão antiga do sistema aberta. */
  VERSAO_ANTIGA,
  /** Defeito em uma operação do servidor. */
  SERVIDOR,
  BANCO,
  DISCO,
  ANTIVIRUS,
  BACKUP,
  SOBRECARGA;

  private static final int PROFUNDIDADE = 10;
  private static final String DISCO_CHEIO = "53100";
  private static final String DEMOROU = "57014";

  public static Causa de(Throwable erro) {
    Causa c = SERVIDOR;
    Throwable e = erro;
    // A de dentro diz mais: "disco cheio" chega embrulhado como falha do banco.
    for (int i = 0; e != null && i < PROFUNDIDADE; i++, e = e.getCause()) {
      Causa desta = desta(e);
      if (desta != SERVIDOR) c = desta;
    }
    return c;
  }

  private static Causa desta(Throwable e) {
    return switch (e) {
      case Falha f when f.codigo().equals("antivirus_fora") -> ANTIVIRUS;
      case Falha f when f.codigo().equals("backup_falhou") -> BACKUP;
      case SQLException s -> doBanco(s.getSQLState());
      case DataAccessResourceFailureException x -> BANCO;
      case CannotCreateTransactionException x -> BANCO;
      case OutOfMemoryError x -> SOBRECARGA;
      case TimeoutException x -> SOBRECARGA;
      case IOException x when String.valueOf(x.getMessage()).contains("No space left") -> DISCO;
      default -> SERVIDOR;
    };
  }

  /** Classes do PostgreSQL: 08 é conexão, 53 é falta de recurso, 57P é o banco desligando. */
  private static Causa doBanco(String estado) {
    if (estado == null) return SERVIDOR;
    if (estado.equals(DISCO_CHEIO)) return DISCO;
    if (estado.equals(DEMOROU)) return SOBRECARGA;
    return estado.startsWith("08") || estado.startsWith("57P") || estado.startsWith("53")
        ? BANCO
        : SERVIDOR;
  }
}
