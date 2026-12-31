package br.com.cca.gestao.clube.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;

/** Um aluno em um encontro. Não conta na frequência da turma. */
@Entity
public class PresencaNoClube implements Auditavel {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ForaDaAuditoria("é o próprio registro")
  @ManyToOne(fetch = FetchType.LAZY)
  private Encontro encontro;

  @ForaDaAuditoria("é a pessoa do registro")
  private long alunoId;

  private long turmaId;
  private boolean venceu;

  protected PresencaNoClube() {}

  public PresencaNoClube(Encontro encontro, long alunoId, long turmaId, boolean venceu) {
    this.encontro = encontro;
    this.alunoId = alunoId;
    this.turmaId = turmaId;
    this.venceu = venceu;
  }

  public void mudar(boolean venceu) {
    this.venceu = venceu;
  }

  public Encontro encontro() {
    return encontro;
  }

  public long alunoId() {
    return alunoId;
  }

  public long turmaId() {
    return turmaId;
  }

  public boolean venceu() {
    return venceu;
  }

  @Override
  public Registro registro() {
    Registro e = encontro.registro();
    return new Registro(
        e.modulo(), "presenca_no_clube", id.toString(), "alunos", alunoId, e.texto(), e.rota());
  }
}
