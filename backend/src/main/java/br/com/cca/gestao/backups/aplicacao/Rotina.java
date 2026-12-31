package br.com.cca.gestao.backups.aplicacao;

import br.com.cca.gestao.backups.aplicacao.Backups.Tipo;
import br.com.cca.gestao.backups.infra.BackupsNoBanco;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.valor.Datas;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.ZonedDateTime;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Todo dia, a partir das 3h: copia, ensaia se já faz um mês e apaga o que venceu. Pergunta de
 * tempos em tempos se falta algo, em vez de ter hora marcada: servidor desligado às 3h copia ao
 * voltar.
 */
@Component
class Rotina {
  private static final Logger LOG = LoggerFactory.getLogger(Rotina.class);
  private static final int HORA = 3;
  private static final int TENTATIVAS = 3;
  private static final Duration ESPERA = Duration.ofHours(1);

  /** O último ensaio bom precisa ter menos de 31 dias. */
  private static final Duration ENSAIO = Duration.ofDays(29);

  private final Backups backups;
  private final Ensaios ensaios;
  private final Vencidos vencidos;
  private final BackupsNoBanco banco;

  Rotina(Backups backups, Ensaios ensaios, Vencidos vencidos, BackupsNoBanco banco) {
    this.backups = backups;
    this.ensaios = ensaios;
    this.vencidos = vencidos;
    this.banco = banco;
  }

  @Scheduled(fixedDelayString = "PT15M", initialDelayString = "PT5M")
  void passar() {
    try {
      passar(ZonedDateTime.now(Datas.ZONA));
    } catch (Falha e) {
      LOG.info("Rotina de backup adiada: {}", e.getMessage());
    }
  }

  void passar(ZonedDateTime agora) {
    ZonedDateTime hoje = agora.toLocalDate().atTime(HORA, 0).atZone(agora.getZone());
    Instant desde = (agora.isBefore(hoje) ? hoje.minusDays(1) : hoje).toInstant();
    var dia = banco.daRotina(desde);
    if (dia.feito() || dia.falhas() >= TENTATIVAS) return;
    if (dia.ultimaFalha() != null && dia.ultimaFalha().plus(ESPERA).isAfter(agora.toInstant()))
      return;
    boolean domingo = desde.atZone(agora.getZone()).getDayOfWeek() == DayOfWeek.SUNDAY;
    if (!backups.fazer(domingo ? Tipo.SEMANAL : Tipo.DIARIO)) return;
    Instant teste = banco.ultimoTeste().orElse(Instant.EPOCH);
    if (teste.isBefore(agora.toInstant().minus(ENSAIO))) ensaios.ensaiar();
    vencidos.apagar(agora.toInstant());
  }
}
