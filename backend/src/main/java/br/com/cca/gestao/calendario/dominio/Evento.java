package br.com.cca.gestao.calendario.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.Set;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;

@Entity
public class Evento implements Auditavel {
  public enum Tipo {
    FERIADO,
    RECESSO,
    THEMATIC,
    COMEMORACAO,
    REUNIAO_PAIS,
    REUNIAO_PEDAGOGICA,
    PRAZO,
    OUTRO;

    /** Nestes dias não se espera aula. */
    public boolean semAula() {
      return this == FERIADO || this == RECESSO;
    }
  }

  /**
   * @param horaInicio vazia, como o fim, no evento de dia inteiro
   * @param turmaIds vazio: da escola toda
   */
  public record Dados(
      Tipo tipo,
      String titulo,
      String descricao,
      LocalDate inicio,
      LocalDate fim,
      String horaInicio,
      String horaFim,
      Set<Long> turmaIds) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Enumerated(EnumType.STRING)
  private Tipo tipo;

  private String titulo;
  private String descricao;
  private LocalDate inicio;
  private LocalDate fim;
  private String horaInicio;
  private String horaFim;

  @ForaDaAuditoria("acompanha as turmas")
  private boolean geral;

  @ForaDaAuditoria("registradas pelo nome, por quem grava")
  @ElementCollection
  @CollectionTable(name = "evento_turma", joinColumns = @JoinColumn(name = "evento_id"))
  @Column(name = "turma_id")
  @Fetch(FetchMode.SUBSELECT)
  private Set<Long> turmaIds = new HashSet<>();

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private String por;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private Instant em;

  @ForaDaAuditoria("registrado como exclusão")
  private String excluidoPor;

  @ForaDaAuditoria("registrado como exclusão")
  private Instant excluidoEm;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Evento() {}

  public Evento(Dados d, String por) {
    mudar(d, por);
  }

  public final void mudar(Dados d, String por) {
    tipo = d.tipo;
    titulo = d.titulo;
    descricao = d.descricao;
    inicio = d.inicio;
    fim = d.fim;
    horaInicio = d.horaInicio;
    horaFim = d.horaFim;
    geral = d.turmaIds.isEmpty();
    if (!turmaIds.equals(d.turmaIds)) {
      turmaIds.retainAll(d.turmaIds);
      turmaIds.addAll(d.turmaIds);
    }
    this.por = por;
    this.em = Instant.now().truncatedTo(ChronoUnit.MICROS);
  }

  /** Sai das telas; o registro fica. */
  public void excluir(String quem) {
    excluidoPor = quem;
    excluidoEm = Instant.now().truncatedTo(ChronoUnit.MICROS);
  }

  public Dados dados() {
    return new Dados(
        tipo, titulo, descricao, inicio, fim, horaInicio, horaFim, Set.copyOf(turmaIds));
  }

  public Long id() {
    return id;
  }

  public String por() {
    return por;
  }

  public Instant em() {
    return em;
  }

  @Override
  public Registro registro() {
    return new Registro(
        "calendario", "evento", id.toString(), null, null, titulo, "/calendario/" + id);
  }
}
