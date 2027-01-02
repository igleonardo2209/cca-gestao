package br.com.cca.gestao.backups.aplicacao;

import br.com.cca.gestao.backups.infra.BackupsNoBanco;
import br.com.cca.gestao.backups.infra.Cofre;
import br.com.cca.gestao.backups.infra.Postgres;
import br.com.cca.gestao.compartilhado.seguranca.ProblemaNoBackup;
import java.io.IOException;
import java.sql.Connection;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

/**
 * Tira da pasta as cópias de mais de 90 dias, menos a que estiver com restauração pedida. Anexo e
 * foto saem quando nenhuma cópia que ficou os usa.
 */
@Component
class Vencidos {
  private static final Logger LOG = LoggerFactory.getLogger(Vencidos.class);
  static final Duration GUARDA = Duration.ofDays(90);

  private final Postgres postgres;
  private final Cofre cofre;
  private final Restaurador restaurador;
  private final BackupsNoBanco banco;
  private final ApplicationEventPublisher eventos;

  Vencidos(
      Postgres postgres,
      Cofre cofre,
      Restaurador restaurador,
      BackupsNoBanco banco,
      ApplicationEventPublisher eventos) {
    this.postgres = postgres;
    this.cofre = cofre;
    this.restaurador = restaurador;
    this.banco = banco;
    this.eventos = eventos;
  }

  /** Só depois de uma cópia nova dar certo: sem ela, nenhuma antiga sai. */
  void apagar(Instant agora) {
    Instant limite = agora.minus(GUARDA);
    try (Connection vez = postgres.reservar()) {
      cofre.apagarPedacos();
      Set<String> pedidas = new HashSet<>(banco.comRestauracaoPedida());
      Set<String> usados = new HashSet<>();
      for (String nome : cofre.nomes()) {
        if (Backups.quando(nome).isBefore(limite) && !pedidas.contains(nome)) {
          // Primeiro o arquivo: se parar aqui, a próxima vez termina.
          cofre.apagarDoBanco(nome);
          banco.apagado(nome);
        } else {
          usados.addAll(restaurador.conteudo(nome).arquivos());
        }
      }
      banco.esquecerFalhas(limite);
      cofre.apagarArquivosMenos(usados);
    } catch (IOException | SQLException e) {
      // Se uma cópia não abre, não dá para saber quais anexos ela usa: nenhum sai.
      LOG.error("Limpeza de backups falhou: {}", e.getMessage());
      eventos.publishEvent(new ProblemaNoBackup());
    }
  }
}
