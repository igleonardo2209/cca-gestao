package br.com.cca.gestao.turmas.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.LocalDate;

/**
 * Outro professor dá as aulas da turma por um período. Não se altera: remove-se e marca-se outra.
 */
@Entity
public class Substituicao implements Auditavel {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private long turmaId;
  private long substitutoId;
  private long titularId;
  private LocalDate inicio;
  private LocalDate fim;
  private String motivo;

  @ForaDaAuditoria("a auditoria já diz quem")
  private String por;

  protected Substituicao() {}

  public Substituicao(
      Turma t, long substitutoId, LocalDate inicio, LocalDate fim, String motivo, String por) {
    this.turmaId = t.id();
    this.titularId = t.atual().professorId();
    this.substitutoId = substitutoId;
    this.inicio = inicio;
    this.fim = fim;
    this.motivo = motivo;
    this.por = por;
  }

  public boolean noPeriodo(LocalDate de, LocalDate ate) {
    return !inicio.isAfter(ate) && !fim.isBefore(de);
  }

  public Long id() {
    return id;
  }

  public long turmaId() {
    return turmaId;
  }

  public long substitutoId() {
    return substitutoId;
  }

  public long titularId() {
    return titularId;
  }

  public LocalDate inicio() {
    return inicio;
  }

  public LocalDate fim() {
    return fim;
  }

  public String motivo() {
    return motivo;
  }

  public String por() {
    return por;
  }

  @Override
  public Registro registro() {
    return new Registro(
        "turmas", "substituicao", id.toString(), "equipe", substitutoId, "", "/turmas/" + turmaId);
  }
}
