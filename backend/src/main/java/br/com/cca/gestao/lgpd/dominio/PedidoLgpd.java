package br.com.cca.gestao.lgpd.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import br.com.cca.gestao.compartilhado.auditoria.Sigiloso;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;

/** O que a pessoa pediu sobre os próprios dados. */
@Entity
public class PedidoLgpd implements Auditavel {
  /** Prazo da LGPD (art. 19) para entregar a declaração completa. */
  private static final int PRAZO_DIAS = 15;

  public enum Tipo {
    ACESSO,
    EXPORTACAO,
    CORRECAO,
    EXCLUSAO
  }

  public enum Situacao {
    ABERTO,
    ATENDIDO,
    NEGADO
  }

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Enumerated(EnumType.STRING)
  private Tipo tipo;

  @Enumerated(EnumType.STRING)
  @ForaDaAuditoria("está no próprio registro")
  private Titular.Tipo titularTipo;

  @ForaDaAuditoria("está no próprio registro")
  private long titularId;

  @Sigiloso private String solicitante;
  @Sigiloso private String detalhe;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private Instant em;

  private LocalDate prazo;

  @Enumerated(EnumType.STRING)
  private Situacao situacao = Situacao.ABERTO;

  @Sigiloso private String resposta = "";

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private String por;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private Instant concluidoEm;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected PedidoLgpd() {}

  public PedidoLgpd(
      Tipo tipo, Titular t, String solicitante, String detalhe, LocalDate hoje, String por) {
    this.tipo = tipo;
    this.titularTipo = t.tipo();
    this.titularId = t.id();
    this.solicitante = solicitante;
    this.detalhe = detalhe;
    this.em = Instant.now();
    this.prazo = hoje.plusDays(PRAZO_DIAS);
    this.por = por;
  }

  /** Uma vez só, e sempre com a resposta dada à pessoa. */
  public void concluir(Situacao nova, String resposta) {
    if (situacao != Situacao.ABERTO) throw new Falha(409, "pedido_concluido");
    Falha.exigir(nova != Situacao.ABERTO && !resposta.isEmpty());
    this.situacao = nova;
    this.resposta = resposta;
    this.concluidoEm = Instant.now();
  }

  /** Fica que houve o pedido, a data e a resposta. */
  public void esquecer() {
    solicitante = "";
    detalhe = "";
  }

  public Long id() {
    return id;
  }

  public Tipo tipo() {
    return tipo;
  }

  public Titular.Tipo titularTipo() {
    return titularTipo;
  }

  public long titularId() {
    return titularId;
  }

  public String solicitante() {
    return solicitante;
  }

  public String detalhe() {
    return detalhe;
  }

  public Instant em() {
    return em;
  }

  public LocalDate prazo() {
    return prazo;
  }

  public Situacao situacao() {
    return situacao;
  }

  public String resposta() {
    return resposta;
  }

  public String por() {
    return por;
  }

  public Instant concluidoEm() {
    return concluidoEm;
  }

  @Override
  public Registro registro() {
    return new Registro(
        "seguranca",
        "pedido",
        id.toString(),
        titularTipo.name(),
        titularId,
        "LGPD",
        "/seguranca/lgpd/" + id);
  }
}
