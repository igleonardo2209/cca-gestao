package br.com.cca.gestao.champions.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.Set;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;

/** O que foi lançado à mão para uma turma, em uma semana, por uma forma de pontuar. */
@Entity
public class PontoChampions implements Auditavel {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private long turmaId;
  private LocalDate semana;
  private long criterioId;
  private int quantidade;
  private int pontos;

  @ForaDaAuditoria("cada aluno tem registro próprio, feito por quem grava")
  @ElementCollection
  @CollectionTable(name = "aluno_no_champions", joinColumns = @JoinColumn(name = "ponto_id"))
  @Column(name = "aluno_id")
  @Fetch(FetchMode.SUBSELECT)
  private Set<Long> alunoIds = new HashSet<>();

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private String por;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private Instant em;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected PontoChampions() {}

  /**
   * @param semana a segunda-feira
   * @param pontos quanto a forma de pontuar vale hoje
   */
  public PontoChampions(long turmaId, LocalDate semana, long criterioId, int pontos) {
    this.turmaId = turmaId;
    this.semana = semana;
    this.criterioId = criterioId;
    this.pontos = pontos;
  }

  /**
   * @param alunos vazio quando só se sabe quantos foram
   */
  public void lancar(int quantidade, Set<Long> alunos, String por) {
    this.quantidade = quantidade;
    alunoIds.retainAll(alunos);
    alunoIds.addAll(alunos);
    this.por = por;
    this.em = Instant.now().truncatedTo(ChronoUnit.MICROS);
  }

  public Long id() {
    return id;
  }

  public long turmaId() {
    return turmaId;
  }

  public LocalDate semana() {
    return semana;
  }

  public long criterioId() {
    return criterioId;
  }

  public int quantidade() {
    return quantidade;
  }

  public int pontos() {
    return pontos;
  }

  public Set<Long> alunoIds() {
    return Set.copyOf(alunoIds);
  }

  public String por() {
    return por;
  }

  @Override
  public Registro registro() {
    return new Registro(
        "champions", "ponto", id.toString(), null, null, semana.toString(), "/champions");
  }
}
