package br.com.cca.gestao.clube.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/** Um encontro do Conversation Club. Vale para alunos de qualquer turma (D74). */
@Entity
public class Encontro implements Auditavel {
  public record Dados(
      LocalDate data, String inicio, String fim, String tema, long idiomaId, long professorId) {
    public boolean sobrepoe(Dados o) {
      return data.equals(o.data)
          && professorId == o.professorId
          && inicio.compareTo(o.fim) < 0
          && o.inicio.compareTo(fim) < 0;
    }
  }

  public record Pontos(int presenca, int vencedor) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private LocalDate data;
  private String inicio;
  private String fim;
  private String tema;

  @ForaDaAuditoria("quase nunca muda, e o professor já diz")
  private long idiomaId;

  private long professorId;

  @ForaDaAuditoria("acompanha a primeira presença")
  private Integer pontosPresenca;

  @ForaDaAuditoria("acompanha a primeira presença")
  private Integer pontosVencedor;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private String por;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private Instant em;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Encontro() {}

  public Encontro(Dados d, String por) {
    mudar(d);
    assinar(por);
  }

  public final void mudar(Dados d) {
    data = d.data;
    inicio = d.inicio;
    fim = d.fim;
    tema = d.tema;
    idiomaId = d.idiomaId;
    professorId = d.professorId;
  }

  /**
   * @param p {@code null} quando a última presença foi tirada
   */
  public void pontuar(Pontos p, String por) {
    pontosPresenca = p == null ? null : (Integer) p.presenca;
    pontosVencedor = p == null ? null : (Integer) p.vencedor;
    assinar(por);
  }

  private void assinar(String por) {
    this.por = por;
    this.em = Instant.now().truncatedTo(ChronoUnit.MICROS);
  }

  public Long id() {
    return id;
  }

  public Dados dados() {
    return new Dados(data, inicio, fim, tema, idiomaId, professorId);
  }

  /** {@code null} enquanto ninguém foi marcado. */
  public Pontos pontos() {
    return pontosPresenca == null ? null : new Pontos(pontosPresenca, pontosVencedor);
  }

  public boolean registrado() {
    return pontosPresenca != null;
  }

  @Override
  public Registro registro() {
    return new Registro(
        "clube",
        "encontro",
        id.toString(),
        null,
        null,
        tema.isEmpty() ? data.toString() : data + " · " + tema,
        "/conversation-club/" + id);
  }
}
