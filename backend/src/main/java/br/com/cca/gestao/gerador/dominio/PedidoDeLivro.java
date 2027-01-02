package br.com.cca.gestao.gerador.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import br.com.cca.gestao.compartilhado.auditoria.Sigiloso;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.valor.Datas;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;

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

  public enum Forma {
    PIX,
    DINHEIRO,
    CREDITO,
    DEBITO,
    BOLETO,
    TRANSFERENCIA;

    public static boolean existe(String nome) {
      return Arrays.stream(values()).anyMatch(f -> f.name().equals(nome));
    }
  }

  /**
   * @param valor em centavos; zero é livro dado pela escola
   * @param data em que o livro foi pedido
   */
  public record Pagamento(int valor, String pagador, Forma forma, LocalDate data) {
    /** Dez mil reais: acima disso é erro de digitação. */
    private static final int MAIOR = 1_000_000;

    private static final int MAIOR_NOME = 120;

    public Pagamento {
      Falha.exigir(valor >= 0 && valor <= MAIOR);
      Falha.exigir(!pagador.isEmpty() && pagador.length() <= MAIOR_NOME);
      Falha.exigir(!data.isAfter(Datas.hoje()));
    }

    @Override
    public String toString() {
      return "Pagamento[…]";
    }
  }

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private long alunoId;
  private long livroId;
  private LocalDate chegada;
  private LocalDate entrega;

  // Os quatro andam juntos; vazios no pedido que só está na folha do gerador.
  private Integer valor;

  @Sigiloso private String pagador;

  @Enumerated(EnumType.STRING)
  private Forma forma;

  private LocalDate pedidoEm;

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

  /** Livro pago não passa para outro aluno nem vira outro livro. */
  public final void mudar(Dados d) {
    if (pedidoEm != null && (d.alunoId != alunoId || d.livroId != livroId))
      throw new Falha(409, "livro_pago");
    alunoId = d.alunoId;
    livroId = d.livroId;
    chegada = d.chegada;
    entrega = d.entrega;
  }

  public void pagar(Pagamento p) {
    valor = p.valor;
    pagador = p.pagador;
    forma = p.forma;
    pedidoEm = p.data;
  }

  public void trocarLivro(long livro) {
    livroId = livro;
  }

  /** {@code null} enquanto não foi pago. */
  public Pagamento pagamento() {
    return pedidoEm == null ? null : new Pagamento(valor, pagador, forma, pedidoEm);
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
