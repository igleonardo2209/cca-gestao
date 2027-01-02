package br.com.cca.gestao.turmas.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import br.com.cca.gestao.compartilhado.valor.Horario;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Version;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.ListIndexBase;
import org.hibernate.type.SqlTypes;

/** A turma é permanente: muda de livro e só encerra no fim do curso. */
@Entity
public class Turma implements Auditavel {
  public enum Situacao {
    ATIVA,
    ENCERRADA
  }

  /** O que a tela preenche, já conferido. */
  public record Dados(
      String nome,
      String emoji,
      long idiomaId,
      long livroId,
      long professorId,
      int ano,
      int capacidade,
      List<Horario> horarios) {}

  /**
   * Um livro que a turma fez ou está fazendo.
   *
   * @param professorId o titular; nos livros passados, quem era no fim
   * @param esquemaId versão da avaliação que vale para a turma, mesmo que o livro mude depois
   */
  @Embeddable
  public record Ciclo(
      long livroId, long professorId, Long esquemaId, LocalDate inicio, LocalDate fim) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private String codigo;
  private String nome;
  private String emoji;

  @ForaDaAuditoria("acompanha o livro")
  private long idiomaId;

  private int ano;
  private int capacidade;

  @JdbcTypeCode(SqlTypes.JSON)
  private List<Horario> horarios;

  /** Páginas do livro por aula. */
  private Integer metaPaginas;

  @Enumerated(EnumType.STRING)
  private Situacao situacao = Situacao.ATIVA;

  @ForaDaAuditoria("livro e professor são registrados pelo nome, por quem grava")
  @ElementCollection
  @CollectionTable(name = "turma_ciclo", joinColumns = @JoinColumn(name = "turma_id"))
  @OrderColumn(name = "ciclo")
  @ListIndexBase(1)
  @Fetch(FetchMode.SUBSELECT)
  private List<Ciclo> ciclos = new ArrayList<>();

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Turma() {}

  public Turma(String codigo, Dados d, Long esquemaId, LocalDate hoje) {
    this.codigo = codigo;
    ciclos.add(new Ciclo(d.livroId, d.professorId, esquemaId, hoje, null));
    gravar(d);
  }

  /**
   * @param esquemaId a avaliação do livro; só vale se ele mudou
   */
  public void mudar(Dados d, Long esquemaId) {
    Ciclo c = atual();
    trocarAtual(
        new Ciclo(
            d.livroId,
            d.professorId,
            c.livroId == d.livroId ? c.esquemaId : esquemaId,
            c.inicio,
            c.fim));
    gravar(d);
  }

  private void gravar(Dados d) {
    nome = d.nome;
    emoji = d.emoji;
    idiomaId = d.idiomaId;
    ano = d.ano;
    capacidade = d.capacidade;
    // Lista igual não vira mudança na auditoria.
    if (!d.horarios.equals(horarios)) horarios = List.copyOf(d.horarios);
  }

  /** Turma aberta antes de o livro ter avaliação recebe a primeira que for ativada. */
  public void receberAvaliacao(long esquemaId) {
    Ciclo c = atual();
    if (c.esquemaId == null)
      trocarAtual(new Ciclo(c.livroId, c.professorId, esquemaId, c.inicio, c.fim));
  }

  public void mudarMeta(Integer paginas) {
    metaPaginas = paginas;
  }

  public Integer metaPaginas() {
    return metaPaginas;
  }

  public void encerrar() {
    situacao = Situacao.ENCERRADA;
  }

  /** Termina o livro atual e começa outro, que pode ser o mesmo de novo. */
  public void seguir(long livroId, Long esquemaId, LocalDate hoje) {
    Ciclo c = atual();
    trocarAtual(new Ciclo(c.livroId, c.professorId, c.esquemaId, c.inicio, hoje));
    ciclos.add(new Ciclo(livroId, c.professorId, esquemaId, hoje, null));
  }

  private void trocarAtual(Ciclo novo) {
    if (!novo.equals(atual())) ciclos.set(ciclos.size() - 1, novo);
  }

  public Ciclo atual() {
    return ciclos.getLast();
  }

  /** O livro da turma pelo número, a partir de 1. */
  public Ciclo ciclo(int numero) {
    return ciclos.get(numero - 1);
  }

  /** O número do livro atual. */
  public int numeroDoCiclo() {
    return ciclos.size();
  }

  /**
   * Endereço das notas de um livro: "3" é o atual e "3-1" o primeiro, depois que ela passou dele.
   */
  public String chave(int numero) {
    return numero == ciclos.size() ? id.toString() : id + "-" + numero;
  }

  public Dados dados() {
    Ciclo c = atual();
    return new Dados(nome, emoji, idiomaId, c.livroId, c.professorId, ano, capacidade, horarios);
  }

  public boolean ativa() {
    return situacao == Situacao.ATIVA;
  }

  public Long id() {
    return id;
  }

  public String codigo() {
    return codigo;
  }

  public String nome() {
    return nome;
  }

  public long idiomaId() {
    return idiomaId;
  }

  public int capacidade() {
    return capacidade;
  }

  public List<Horario> horarios() {
    return horarios;
  }

  public Situacao situacao() {
    return situacao;
  }

  @Override
  public Registro registro() {
    return new Registro("turmas", "turma", id.toString(), null, null, nome, "/turmas/" + id);
  }
}
