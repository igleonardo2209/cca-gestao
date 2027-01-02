package br.com.cca.gestao.catalogo.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Version;
import java.util.List;

/** Idioma que a escola ensina, com os níveis na ordem em que se avança. */
@Entity
public class Idioma implements Auditavel {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private String nome;
  private List<String> niveis;

  @ForaDaAuditoria("posição na lista")
  private int ordem;

  private boolean ativo;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Idioma() {}

  public Idioma(String nome) {
    this.nome = nome;
  }

  public void mudar(List<String> niveis, boolean ativo, int ordem) {
    // Lista igual não vira mudança na auditoria.
    if (!niveis.equals(this.niveis)) this.niveis = List.copyOf(niveis);
    this.ativo = ativo;
    this.ordem = ordem;
  }

  public Long id() {
    return id;
  }

  public String nome() {
    return nome;
  }

  public List<String> niveis() {
    return List.copyOf(niveis);
  }

  public boolean ativo() {
    return ativo;
  }

  /** Como aparece na auditoria do livro. */
  @Override
  public String toString() {
    return nome;
  }

  @Override
  public Registro registro() {
    return new Registro(
        "configuracoes", "idioma", id.toString(), null, null, nome, "/configuracoes");
  }
}
