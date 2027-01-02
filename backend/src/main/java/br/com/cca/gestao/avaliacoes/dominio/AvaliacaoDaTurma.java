package br.com.cca.gestao.avaliacoes.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.LocalDate;

/** Uma avaliação de um critério, em uma prova de um livro da turma. */
@Entity
@Table(name = "avaliacao_turma")
public class AvaliacaoDaTurma implements Auditavel {
  /**
   * O que a tela preenche, já conferido.
   *
   * @param maximo nota mais alta; é convertida para os pontos do critério
   * @param peso entre as avaliações do mesmo critério
   */
  public record Dados(
      String criterio,
      String nome,
      String descricao,
      LocalDate data,
      BigDecimal maximo,
      BigDecimal peso) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private long turmaId;

  @ForaDaAuditoria("número interno do livro da turma")
  private int ciclo;

  private String prova;
  private String criterio;
  private String nome;
  private String descricao;
  private LocalDate data;
  private BigDecimal maximo;
  private BigDecimal peso;
  private long professorId;

  @ForaDaAuditoria("a Thematic Class tem o próprio registro")
  private Long thematicId;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected AvaliacaoDaTurma() {}

  /**
   * @param thematicId veio desta Thematic Class: nota, nome e data mudam lá; {@code null} nas
   *     outras
   */
  public AvaliacaoDaTurma(
      long turmaId, int ciclo, String prova, Dados d, long professorId, Long thematicId) {
    this.thematicId = thematicId;
    this.turmaId = turmaId;
    this.ciclo = ciclo;
    this.prova = prova;
    this.professorId = professorId;
    mudar(d);
  }

  public final void mudar(Dados d) {
    criterio = d.criterio;
    nome = d.nome;
    descricao = d.descricao;
    data = d.data;
    // 25 e 25,00 são iguais: sem isto, regravar viraria mudança na auditoria.
    if (maximo == null || maximo.compareTo(d.maximo) != 0) maximo = d.maximo;
    if (peso == null || peso.compareTo(d.peso) != 0) peso = d.peso;
  }

  public Dados dados() {
    return new Dados(criterio, nome, descricao, data, maximo, peso);
  }

  public Long id() {
    return id;
  }

  public long turmaId() {
    return turmaId;
  }

  public int ciclo() {
    return ciclo;
  }

  public String prova() {
    return prova;
  }

  public Long thematicId() {
    return thematicId;
  }

  public long professorId() {
    return professorId;
  }

  @Override
  public Registro registro() {
    return new Registro(
        "avaliacoes", "avaliacao", id.toString(), null, null, nome, "/avaliacoes/" + turmaId);
  }
}
