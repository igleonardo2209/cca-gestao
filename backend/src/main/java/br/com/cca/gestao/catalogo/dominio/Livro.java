package br.com.cca.gestao.catalogo.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Version;

/** Volume de uma coleção. A forma de avaliação fica em {@link EsquemaAvaliacao}. */
@Entity
public class Livro implements Auditavel {
  public enum Publico {
    GERAL,
    INFANTIL
  }

  /** O que a tela preenche, já conferido. */
  public record Dados(
      String nome,
      String colecao,
      Idioma idioma,
      String nivel,
      Publico publico,
      String editora,
      String descricao,
      Integer paginas,
      Livro proximo,
      boolean disponivel) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private String nome;
  private String colecao;

  @ManyToOne(fetch = FetchType.LAZY)
  private Idioma idioma;

  private String nivel;

  @Enumerated(EnumType.STRING)
  private Publico publico;

  private String editora;
  private String descricao;
  private Integer paginas;

  @ManyToOne(fetch = FetchType.LAZY)
  private Livro proximo;

  private boolean disponivel;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Livro() {}

  public Livro(Dados d) {
    mudar(d);
  }

  public final void mudar(Dados d) {
    nome = d.nome;
    colecao = d.colecao;
    idioma = d.idioma;
    nivel = d.nivel;
    publico = d.publico;
    editora = d.editora;
    descricao = d.descricao;
    paginas = d.paginas;
    proximo = d.proximo;
    disponivel = d.disponivel;
  }

  public Long id() {
    return id;
  }

  public Dados dados() {
    return new Dados(
        nome,
        colecao,
        idioma,
        nivel,
        publico,
        editora,
        descricao,
        paginas,
        proximo,
        disponivel);
  }

  public Long proximoId() {
    return proximo == null ? null : proximo.id();
  }

  /** Como aparece na auditoria do livro anterior. */
  @Override
  public String toString() {
    return nome;
  }

  @Override
  public Registro registro() {
    return new Registro(
        "materiais", "livro", id.toString(), null, null, nome, "/materiais/" + id);
  }
}
