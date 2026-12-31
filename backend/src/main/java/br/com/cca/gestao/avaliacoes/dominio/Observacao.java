package br.com.cca.gestao.avaliacoes.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

/** O que a escola escreve no boletim. */
@Entity
@Table(name = "observacao_boletim")
public class Observacao implements Auditavel {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private long turmaId;

  @ForaDaAuditoria("número interno do livro da turma")
  private int ciclo;

  private long alunoId;
  private String texto;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private long porId;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private String por;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private Instant em;

  protected Observacao() {}

  public Observacao(long turmaId, int ciclo, long alunoId, String texto, long porId, String por) {
    this.turmaId = turmaId;
    this.ciclo = ciclo;
    this.alunoId = alunoId;
    this.texto = texto;
    this.porId = porId;
    this.por = por;
    this.em = Instant.now().truncatedTo(ChronoUnit.MICROS);
  }

  public Long id() {
    return id;
  }

  public String texto() {
    return texto;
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

  @Override
  public Registro registro() {
    return new Registro(
        "avaliacoes", "observacao", id.toString(), "alunos", alunoId, "", "/avaliacoes/" + turmaId);
  }
}
