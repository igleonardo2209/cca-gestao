package br.com.cca.gestao.monitoramento.aplicacao;

import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.erro.FalhaInterna;
import br.com.cca.gestao.compartilhado.erro.Rastro;
import br.com.cca.gestao.compartilhado.seguranca.Permissoes;
import br.com.cca.gestao.compartilhado.seguranca.ProblemaNoBackup;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.monitoramento.dominio.Causa;
import br.com.cca.gestao.monitoramento.dominio.FalhaRegistrada;
import br.com.cca.gestao.monitoramento.dominio.ResumoDasFalhas;
import br.com.cca.gestao.monitoramento.infra.FalhasNoBanco;
import br.com.cca.gestao.monitoramento.infra.FalhasNoBanco.Ocorrida;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * As falhas do sistema, com a causa provável (D129). O que acontece espera na memória e é gravado
 * logo depois: assim a falha não atrasa ninguém, e a do próprio banco é guardada quando ele volta.
 */
@Service
public class Falhas {
  private static final Logger LOG = LoggerFactory.getLogger(Falhas.class);
  private static final String CHAVE = "falhas";
  private static final int NA_MEMORIA = 200;
  private static final int DETALHE = 4000;

  /** Os doze meses do gráfico, com folga. */
  private static final Duration GUARDA = Duration.ofDays(400);

  private static final int MESES = 12;

  private final Map<String, Ocorrida> esperando = new ConcurrentHashMap<>();
  private final FalhasNoBanco banco;
  private final Avisos avisos;
  private final TransactionTemplate transacao;

  Falhas(FalhasNoBanco banco, Avisos avisos, TransactionTemplate transacao) {
    this.banco = banco;
    this.avisos = avisos;
    this.transacao = transacao;
  }

  @EventListener
  void aconteceu(FalhaInterna f) {
    Causa causa = Causa.de(f.erro());
    // A cópia que falha avisa por conta própria, também quando ninguém pediu.
    if (causa == Causa.BACKUP) return;
    // Com o banco ou o disco fora, tudo falha: é um problema só.
    boolean geral = causa != Causa.SERVIDOR;
    anotar(
        causa,
        geral ? "" : f.onde(),
        geral ? "" : f.erro().getClass().getName(),
        Rastro.de(f.erro()),
        f.pedido());
  }

  @EventListener
  void aconteceu(ProblemaNoBackup p) {
    anotar(Causa.BACKUP, "", "", "", null);
  }

  /**
   * @param igual além da causa e do lugar, o que separa uma falha da outra
   */
  public void anotar(Causa causa, String onde, String igual, String detalhe, String pedido) {
    String chave = causa + "|" + onde + "|" + igual;
    if (esperando.size() >= NA_MEMORIA && !esperando.containsKey(chave)) return;
    Instant agora = Instant.now();
    String curto = detalhe.substring(0, Math.min(DETALHE, detalhe.length()));
    esperando.merge(
        chave, new Ocorrida(chave, causa, onde, curto, pedido, 1, agora, agora), Ocorrida::com);
  }

  @Scheduled(fixedDelayString = "PT5S")
  public void gravar() {
    for (String chave : List.copyOf(esperando.keySet())) {
      Ocorrida o = esperando.remove(chave);
      if (o == null) continue;
      try {
        transacao.executeWithoutResult(t -> {
          if (banco.somar(o)) avisar();
        });
      } catch (RuntimeException e) {
        esperando.merge(chave, o, (nova, velha) -> velha.com(nova));
        LOG.warn("Falha ainda não guardada: {}", e.getClass().getSimpleName());
        return; // o banco não respondeu: tenta tudo de novo daqui a pouco
      }
    }
  }

  /** Um aviso só, por mais que falhe, até que tudo esteja resolvido. */
  private void avisar() {
    avisos.darBaixa(CHAVE);
    avisos.aQuemPode(
        Permissoes.FALHAS,
        new Aviso(Aviso.Tipo.REGISTRO, "FALHA_NO_SISTEMA", Map.of(), "/falhas", CHAVE),
        null);
  }

  public List<FalhaRegistrada> todas() {
    return banco.todas();
  }

  public FalhaRegistrada resolver(long id, String nota, UsuarioAtual quem) {
    return transacao.execute(t -> {
      banco.uma(id).orElseThrow(Falha::naoEncontrado);
      if (!banco.resolver(id, quem.id(), nota.trim())) throw new Falha(409, "falha_resolvida");
      banco.contarResolucao();
      if (banco.todas().stream().noneMatch(FalhaRegistrada::aberta)) avisos.darBaixa(CHAVE);
      return banco.uma(id).orElseThrow();
    });
  }

  /** Mostra aos outros que alguém já está cuidando, ou devolve para os incidentes. */
  public FalhaRegistrada cuidar(long id, boolean sim, UsuarioAtual quem) {
    return transacao.execute(t -> {
      banco.uma(id).orElseThrow(Falha::naoEncontrado);
      if (!banco.cuidar(id, sim ? quem.id() : null)) throw new Falha(409, "falha_resolvida");
      return banco.uma(id).orElseThrow();
    });
  }

  public ResumoDasFalhas resumo() {
    var abertas = banco.todas().stream().filter(FalhaRegistrada::aberta).toList();
    long andando = abertas.stream().filter(f -> f.andamento() != null).count();
    LocalDate mes = Datas.hoje().withDayOfMonth(1);
    var meses = banco.resolvidasPorMes(mes.minusMonths(MESES - 1), mes);
    return new ResumoDasFalhas(
        abertas.size() - andando,
        andando,
        meses.stream().mapToLong(ResumoDasFalhas.NoMes::resolvidos).sum(),
        meses);
  }

  @Scheduled(fixedDelayString = "P1D", initialDelayString = "PT10M")
  void apagarAntigas() {
    banco.apagarAntesDe(Instant.now().minus(GUARDA));
  }
}
