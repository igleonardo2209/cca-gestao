package br.com.cca.gestao.frequencia.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/** Aula com um professor para repor uma falta justificada. Feita, a falta vale presença (D66). */
@Entity
public class Reposicao implements Auditavel {
  public enum Situacao {
    MARCADA,
    FEITA,
    FALTOU
  }

  /** A aula que o aluno perdeu. */
  public record Falta(long alunoId, long turmaId, LocalDate dataFalta) {}

  public record Encontro(long professorId, LocalDate data, String inicio, String fim) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private long alunoId;
  private long turmaId;
  private LocalDate dataFalta;
  private long professorId;
  private LocalDate data;
  private String inicio;
  private String fim;

  @Enumerated(EnumType.STRING)
  private Situacao situacao = Situacao.MARCADA;

  private String feito = "";

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private String por;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private Instant em;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Reposicao() {}

  public Reposicao(Falta f, Encontro e, String por) {
    this.alunoId = f.alunoId;
    this.turmaId = f.turmaId;
    this.dataFalta = f.dataFalta;
    this.por = por;
    this.em = Instant.now().truncatedTo(ChronoUnit.MICROS);
    remarcar(e);
  }

  public final void remarcar(Encontro e) {
    professorId = e.professorId;
    data = e.data;
    inicio = e.inicio;
    fim = e.fim;
  }

  public void confirmar(boolean veio, String feito) {
    this.situacao = veio ? Situacao.FEITA : Situacao.FALTOU;
    this.feito = veio ? feito : "";
  }

  public Long id() {
    return id;
  }

  public Falta falta() {
    return new Falta(alunoId, turmaId, dataFalta);
  }

  public Encontro encontro() {
    return new Encontro(professorId, data, inicio, fim);
  }

  public Situacao situacao() {
    return situacao;
  }

  public String feito() {
    return feito;
  }

  @Override
  public Registro registro() {
    return new Registro(
        "frequencia",
        "reposicao",
        id.toString(),
        "alunos",
        alunoId,
        dataFalta.toString(),
        "/frequencia/reposicoes");
  }
}
