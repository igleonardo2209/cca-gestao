package br.com.cca.gestao.alunos.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import br.com.cca.gestao.compartilhado.auditoria.Sigiloso;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;

/** Observação interna da equipe sobre o aluno. Não vai para o boletim nem para documentos. */
@Entity
public class Anotacao implements Auditavel {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private long alunoId;
  private long autorId;
  @Sigiloso private String texto;

  @ForaDaAuditoria("a auditoria já diz quando")
  private Instant em;

  @ForaDaAuditoria("acompanha o texto")
  private Instant editadaEm;

  protected Anotacao() {}

  public Anotacao(long alunoId, long autorId, String texto) {
    this.alunoId = alunoId;
    this.autorId = autorId;
    this.texto = texto;
    this.em = Instant.now();
  }

  public void mudar(String novo) {
    texto = novo;
    editadaEm = Instant.now();
  }

  public Long id() {
    return id;
  }

  public long autorId() {
    return autorId;
  }

  public String texto() {
    return texto;
  }

  public Instant em() {
    return em;
  }

  public Instant editadaEm() {
    return editadaEm;
  }

  @Override
  public Registro registro() {
    return new Registro(
        "alunos", "anotacao", id.toString(), "alunos", alunoId, "", "/alunos/" + alunoId);
  }
}
