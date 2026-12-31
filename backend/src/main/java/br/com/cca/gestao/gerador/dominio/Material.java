package br.com.cca.gestao.gerador.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** Um item da lista de materiais que a equipe pede. */
@Entity
@Table(name = "material_pedido")
public class Material implements Auditavel {
  /**
   * @param professor para quem entregar
   */
  public record Dados(String nome, String quantidade, String professor) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private String nome;
  private String quantidade;
  private String professor;

  @ForaDaAuditoria("a auditoria já diz quem")
  private long autorId;

  @ForaDaAuditoria("a auditoria já diz quem")
  private String por;

  @ForaDaAuditoria("a auditoria já diz quando")
  private Instant em;

  protected Material() {}

  public Material(Dados d, long autorId, String por, Instant em) {
    nome = d.nome;
    quantidade = d.quantidade;
    professor = d.professor;
    this.autorId = autorId;
    this.por = por;
    this.em = em;
  }

  public Long id() {
    return id;
  }

  public Dados dados() {
    return new Dados(nome, quantidade, professor);
  }

  public long autorId() {
    return autorId;
  }

  public String por() {
    return por;
  }

  public Instant em() {
    return em;
  }

  @Override
  public Registro registro() {
    return new Registro("gerador", "material", id.toString(), null, null, nome, "/gerador");
  }
}
