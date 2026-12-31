package br.com.cca.gestao.gerador.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import br.com.cca.gestao.compartilhado.erro.Falha;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;

/** O livro encomendado para um aluno, da chegada à entrega. */
@Entity
@Table(name = "pedido_livro")
public class PedidoDeLivro implements Auditavel {
  /**
   * @param chegada {@code null}, como a entrega, enquanto não aconteceu
   */
  public record Dados(long alunoId, long livroId, LocalDate chegada, LocalDate entrega) {
    public Dados {
      Falha.exigir(chegada == null || entrega == null || !entrega.isBefore(chegada));
    }
  }

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private long alunoId;
  private long livroId;
  private LocalDate chegada;
  private LocalDate entrega;

  @ForaDaAuditoria("a auditoria já diz quem")
  private long autorId;

  @ForaDaAuditoria("a auditoria já diz quem")
  private String por;

  @ForaDaAuditoria("a auditoria já diz quando")
  private Instant em;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected PedidoDeLivro() {}

  public PedidoDeLivro(Dados d, long autorId, String por, Instant em) {
    mudar(d);
    this.autorId = autorId;
    this.por = por;
    this.em = em;
  }

  public final void mudar(Dados d) {
    alunoId = d.alunoId;
    livroId = d.livroId;
    chegada = d.chegada;
    entrega = d.entrega;
  }

  public Long id() {
    return id;
  }

  public Dados dados() {
    return new Dados(alunoId, livroId, chegada, entrega);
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
    return new Registro("gerador", "pedidoLivro", id.toString(), "alunos", alunoId, "", "/gerador");
  }
}
