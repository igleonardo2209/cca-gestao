package br.com.cca.gestao.frequencia.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import br.com.cca.gestao.compartilhado.auditoria.Sigiloso;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Mudança na chamada já salva. O professor pede; quem aprova corrige na hora. */
@Entity
public class Correcao implements Auditavel {
  public enum Situacao {
    PENDENTE,
    APROVADA,
    RECUSADA
  }

  public record Mudanca(
      long alunoId, Presenca.Situacao de, Presenca.Situacao para, String justificativa) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @ForaDaAuditoria("está no próprio registro")
  private Aula aula;

  @Sigiloso
  @JdbcTypeCode(SqlTypes.JSON)
  private List<Mudanca> mudancas;

  @Sigiloso private String motivo;

  @Enumerated(EnumType.STRING)
  private Situacao situacao = Situacao.PENDENTE;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private long porId;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private String por;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private Instant em;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private String decididaPor;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Correcao() {}

  public Correcao(Aula aula, List<Mudanca> mudancas, String motivo, long porId, String por) {
    this.aula = aula;
    this.mudancas = List.copyOf(mudancas);
    this.motivo = motivo;
    this.porId = porId;
    this.por = por;
    this.em = Instant.now().truncatedTo(ChronoUnit.MICROS);
  }

  public void decidir(boolean aprovar, String quem) {
    situacao = aprovar ? Situacao.APROVADA : Situacao.RECUSADA;
    decididaPor = quem;
  }

  public Long id() {
    return id;
  }

  public Aula aula() {
    return aula;
  }

  public List<Mudanca> mudancas() {
    return mudancas;
  }

  public String motivo() {
    return motivo;
  }

  public Situacao situacao() {
    return situacao;
  }

  public long porId() {
    return porId;
  }

  public String por() {
    return por;
  }

  public Instant em() {
    return em;
  }

  public String decididaPor() {
    return decididaPor;
  }

  @Override
  public Registro registro() {
    Registro r = aula.registro();
    return new Registro(r.modulo(), "correcao", id.toString(), null, null, r.texto(), r.rota());
  }
}
