package br.com.cca.gestao.champions.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

/** Uma forma de pontuar. Mudar o valor não muda o que já foi lançado. */
@Entity
public class CriterioChampions implements Auditavel {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private String nome;
  private int pontos;

  @ForaDaAuditoria("vem com o sistema e não muda")
  private String origem;

  private boolean removido;

  protected CriterioChampions() {}

  public CriterioChampions(String nome, int pontos) {
    mudar(nome, pontos);
  }

  public final void mudar(String nome, int pontos) {
    this.nome = nome;
    this.pontos = pontos;
  }

  public void remover() {
    removido = true;
  }

  public Long id() {
    return id;
  }

  public String nome() {
    return nome;
  }

  public int pontos() {
    return pontos;
  }

  /** De onde os pontos vêm sozinhos; {@code null} quando são lançados à mão. */
  public String origem() {
    return origem;
  }

  public boolean removido() {
    return removido;
  }

  @Override
  public Registro registro() {
    return new Registro("champions", "criterio", id.toString(), null, null, nome, "/champions");
  }
}
