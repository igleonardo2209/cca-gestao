package br.com.cca.gestao.backups.aplicacao;

import br.com.cca.gestao.backups.infra.BackupsNoBanco;
import br.com.cca.gestao.backups.infra.Postgres;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.ProblemaNoBackup;
import java.io.IOException;
import java.sql.Connection;
import java.sql.SQLException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

/** Prova que a última cópia volta: restaura em um banco separado, compara e apaga. */
@Service
public class Ensaios {
  private static final Logger LOG = LoggerFactory.getLogger(Ensaios.class);

  private final Restaurador restaurador;
  private final Postgres postgres;
  private final BackupsNoBanco banco;
  private final ApplicationEventPublisher eventos;

  Ensaios(
      Restaurador restaurador,
      Postgres postgres,
      BackupsNoBanco banco,
      ApplicationEventPublisher eventos) {
    this.restaurador = restaurador;
    this.postgres = postgres;
    this.banco = banco;
    this.eventos = eventos;
  }

  /** Devolve se deu certo. Sem nenhuma cópia, também não deu. */
  public boolean ensaiar() {
    var ultimo = banco.ultimoNaPasta().orElse(null);
    try (Connection vez = postgres.reservar()) {
      if (ultimo == null) throw new IOException("não há cópia para ensaiar");
      restaurador.ensaiar(ultimo.nome());
      banco.testado(ultimo.id());
      return true;
    } catch (Falha e) {
      throw e; // já há uma cópia ou um ensaio em andamento
    } catch (IOException | SQLException | RuntimeException e) {
      LOG.error("Ensaio falhou: {}: {}", e.getClass().getSimpleName(), e.getMessage());
      eventos.publishEvent(new ProblemaNoBackup());
      return false;
    }
  }
}
