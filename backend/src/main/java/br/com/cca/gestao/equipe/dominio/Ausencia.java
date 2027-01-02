package br.com.cca.gestao.equipe.dominio;

import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import br.com.cca.gestao.compartilhado.erro.Falha;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.LocalDate;

/** Falta, atraso, férias ou afastamento de um professor. */
@Entity
@ForaDaAuditoria("é registrada na ficha da pessoa, sem o motivo")
public class Ausencia {
  private static final int MAX_MINUTOS = 600;

  public enum Tipo {
    FALTA,
    ATRASO,
    FERIAS,
    AFASTAMENTO
  }

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private long colaboradorId;

  @Enumerated(EnumType.STRING)
  private Tipo tipo;

  private LocalDate inicio;
  private LocalDate fim;
  private Integer minutos;
  private String motivo;
  private boolean justificada;

  protected Ausencia() {}

  public Ausencia(
      long colaboradorId,
      Tipo tipo,
      LocalDate inicio,
      LocalDate fim,
      Integer minutos,
      String motivo,
      boolean justificada) {
    Falha.exigir(!fim.isBefore(inicio));
    if (tipo == Tipo.ATRASO)
      Falha.exigir(
          fim.equals(inicio) && minutos != null && minutos > 0 && minutos <= MAX_MINUTOS);
    this.colaboradorId = colaboradorId;
    this.tipo = tipo;
    this.inicio = inicio;
    this.fim = fim;
    this.minutos = tipo == Tipo.ATRASO ? minutos : null;
    this.motivo = motivo;
    this.justificada = justificada;
  }

  public Long id() {
    return id;
  }

  public long colaboradorId() {
    return colaboradorId;
  }

  public Tipo tipo() {
    return tipo;
  }

  public LocalDate inicio() {
    return inicio;
  }

  public LocalDate fim() {
    return fim;
  }

  public Integer minutos() {
    return minutos;
  }

  public String motivo() {
    return motivo;
  }

  public boolean justificada() {
    return justificada;
  }
}
