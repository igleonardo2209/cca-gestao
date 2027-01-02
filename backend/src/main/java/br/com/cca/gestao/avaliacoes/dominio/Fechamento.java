package br.com.cca.gestao.avaliacoes.dominio;

import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * As etapas do fim de um livro: o professor finaliza, a coordenação revisa e a direção confirma.
 */
@Entity
@ForaDaAuditoria("cada etapa é registrada por quem grava, com o nome da turma")
public class Fechamento {
  public enum Etapa {
    ABERTA,
    FINALIZADA,
    REVISADA,
    CONFIRMADA
  }

  public enum Resultado {
    APROVADO,
    REPROVADO
  }

  public enum Acao {
    FINALIZAR(Etapa.ABERTA, "notas:lancar"),
    REVISAR(Etapa.FINALIZADA, "fechamento:revisar"),
    CONFIRMAR(Etapa.REVISADA, "fechamento:confirmar");

    public final Etapa de;
    public final String permissao;

    Acao(Etapa de, String permissao) {
      this.de = de;
      this.permissao = permissao;
    }
  }

  @Embeddable
  public record Passo(String por, Instant em) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private long turmaId;
  private int ciclo;

  @Embedded
  @AttributeOverride(name = "por", column = @Column(name = "finalizada_por"))
  @AttributeOverride(name = "em", column = @Column(name = "finalizada_em"))
  private Passo finalizada;

  @Embedded
  @AttributeOverride(name = "por", column = @Column(name = "revisada_por"))
  @AttributeOverride(name = "em", column = @Column(name = "revisada_em"))
  private Passo revisada;

  @Embedded
  @AttributeOverride(name = "por", column = @Column(name = "confirmada_por"))
  @AttributeOverride(name = "em", column = @Column(name = "confirmada_em"))
  private Passo confirmada;

  private boolean reaberta;

  @JdbcTypeCode(SqlTypes.JSON)
  private List<String> conferir = List.of();

  @JdbcTypeCode(SqlTypes.JSON)
  private Map<Long, Resultado> antes = Map.of();

  @Version private int versao;

  protected Fechamento() {}

  public Fechamento(long turmaId, int ciclo) {
    this.turmaId = turmaId;
    this.ciclo = ciclo;
  }

  public Etapa etapa() {
    if (confirmada != null) return Etapa.CONFIRMADA;
    if (revisada != null) return Etapa.REVISADA;
    return finalizada != null ? Etapa.FINALIZADA : Etapa.ABERTA;
  }

  public void avancar(Acao a, String por) {
    Passo p = new Passo(por, Instant.now().truncatedTo(ChronoUnit.MICROS));
    switch (a) {
      case FINALIZAR -> finalizada = p;
      case REVISAR -> revisada = p;
      case CONFIRMAR -> {
        confirmada = p;
        reaberta = false;
      }
    }
  }

  /**
   * Volta ao começo.
   *
   * @param resultados os que valiam; vazio se ainda não tinha sido confirmada
   */
  public void reabrir(Map<Long, Resultado> resultados) {
    reaberta = reaberta || confirmada != null;
    finalizada = null;
    revisada = null;
    confirmada = null;
    conferir = List.of();
    if (!resultados.isEmpty()) antes = Map.copyOf(resultados);
  }

  public void aConferir(List<String> alunos) {
    conferir = List.copyOf(alunos);
  }

  public long turmaId() {
    return turmaId;
  }

  public int ciclo() {
    return ciclo;
  }

  public Passo finalizada() {
    return finalizada;
  }

  public Passo revisada() {
    return revisada;
  }

  public Passo confirmada() {
    return confirmada;
  }

  public boolean reaberta() {
    return reaberta;
  }

  public List<String> conferir() {
    return conferir;
  }

  public Map<Long, Resultado> antes() {
    return antes;
  }
}
