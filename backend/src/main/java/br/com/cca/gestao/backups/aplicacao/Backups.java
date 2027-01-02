package br.com.cca.gestao.backups.aplicacao;

import br.com.cca.gestao.backups.aplicacao.Copiador.Feita;
import br.com.cca.gestao.backups.infra.BackupsNoBanco;
import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.Cifra;
import br.com.cca.gestao.compartilhado.seguranca.ProblemaNoBackup;
import br.com.cca.gestao.compartilhado.valor.Datas;
import java.io.IOException;
import java.sql.SQLException;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

/** As cópias de segurança. Sem transação: a falha também precisa ficar registrada. */
@Service
public class Backups {
  private static final Logger LOG = LoggerFactory.getLogger(Backups.class);
  private static final String CONCLUIDO = "CONCLUIDO";
  private static final DateTimeFormatter NOME =
      DateTimeFormatter.ofPattern("yyyyMMdd-HHmmssSSS").withZone(Datas.ZONA);

  public enum Tipo {
    DIARIO,
    SEMANAL,
    MANUAL
  }

  /**
   * @param tamanhoArquivos dos anexos e fotos que esta cópia usa; eles são guardados uma vez só
   * @param testadoEm última restauração de ensaio
   */
  public record Backup(
      long id,
      Tipo tipo,
      Instant inicio,
      Instant fim,
      String situacao,
      long tamanhoBanco,
      long tamanhoArquivos,
      String hash,
      Instant testadoEm) {}

  public record Painel(
      List<Backup> backups,
      List<Restauracoes.Restauracao> restauracoes,
      Instant ultimo,
      Instant ultimoTeste) {}

  private final Copiador copiador;
  private final BackupsNoBanco banco;
  private final Restauracoes restauracoes;
  private final Auditoria auditoria;
  private final ApplicationEventPublisher eventos;

  Backups(
      Copiador copiador,
      BackupsNoBanco banco,
      Restauracoes restauracoes,
      Auditoria auditoria,
      ApplicationEventPublisher eventos) {
    this.copiador = copiador;
    this.banco = banco;
    this.restauracoes = restauracoes;
    this.auditoria = auditoria;
    this.eventos = eventos;
  }

  public Painel painel() {
    List<Backup> l = banco.todos();
    return new Painel(
        l,
        restauracoes.todas(),
        l.stream()
            .filter(b -> b.situacao().equals(CONCLUIDO))
            .map(Backup::fim)
            .findFirst()
            .orElse(null),
        l.stream()
            .map(Backup::testadoEm)
            .filter(Objects::nonNull)
            .max(Comparator.naturalOrder())
            .orElse(null));
  }

  public Painel fazerAgora() {
    if (!fazer(Tipo.MANUAL)) throw new Falha(503, "backup_falhou");
    return painel();
  }

  /** O dia da cópia, pelo nome: vale mesmo para a que o banco não conhece. */
  static Instant quando(String nome) {
    return NOME.parse(nome.substring(4, 22), Instant::from);
  }

  /** Devolve se deu certo. */
  boolean fazer(Tipo tipo) {
    Instant inicio = Instant.now();
    String nome = "cca-" + NOME.format(inicio) + "-" + Cifra.sortearLetras(4) + ".bkp";
    try {
      Feita f = copiador.copiar(nome, inicio);
      long id =
          banco.concluido(tipo, inicio, nome, f.banco(), f.tamanhoArquivos(), f.ausentes().size());
      auditar(id);
      if (!f.ausentes().isEmpty()) {
        LOG.error("Backup {} sem {} arquivo(s): {}", id, f.ausentes().size(), f.ausentes());
        eventos.publishEvent(new ProblemaNoBackup());
      }
      return true;
    } catch (Falha e) {
      throw e; // já há um em andamento
    } catch (IOException | SQLException | RuntimeException e) {
      LOG.error("Backup falhou: {}: {}", e.getClass().getSimpleName(), e.getMessage());
      auditar(banco.falhou(tipo, inicio));
      eventos.publishEvent(new ProblemaNoBackup());
      return false;
    }
  }

  private void auditar(long id) {
    auditoria.registrar(
        Auditoria.Acao.CRIOU,
        new Auditavel.Registro("seguranca", "backup", "" + id, null, null, "Backup " + id, null),
        List.of());
  }
}
