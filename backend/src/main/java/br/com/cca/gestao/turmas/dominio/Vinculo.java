package br.com.cca.gestao.turmas.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.Version;
import java.time.LocalDate;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;

/** Uma passagem do aluno pela turma. Sair e voltar são duas. */
@Entity
public class Vinculo implements Auditavel {
  public enum Saida {
    TRANSFERENCIA,
    INTERRUPCAO,
    RETIRADA,
    ENCERRAMENTO,
    REPROVACAO
  }

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private long turmaId;
  private long alunoId;

  @ForaDaAuditoria("acompanha a turma")
  private long idiomaId;

  private LocalDate inicio;
  private LocalDate fim;

  @Enumerated(EnumType.STRING)
  private Saida saida;

  /** Por livro da turma, a primeira prova obrigatória, a partir de 1. */
  @ForaDaAuditoria("registrada com as unidades, por quem grava")
  @ElementCollection
  @CollectionTable(name = "vinculo_ciclo", joinColumns = @JoinColumn(name = "vinculo_id"))
  @MapKeyColumn(name = "ciclo")
  @Column(name = "desde")
  @Fetch(FetchMode.SUBSELECT)
  private Map<Integer, Integer> desde = new HashMap<>();

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Vinculo() {}

  public Vinculo(Turma t, long alunoId, LocalDate hoje, int desde) {
    this.turmaId = t.id();
    this.idiomaId = t.idiomaId();
    this.alunoId = alunoId;
    this.inicio = hoje;
    this.desde.put(t.numeroDoCiclo(), desde);
  }

  public void sair(LocalDate hoje, Saida motivo) {
    fim = hoje;
    saida = motivo;
  }

  /** No último livro que fez, que para quem está na turma é o atual. */
  public void comecarNa(int prova) {
    desde.put(ultimoCiclo(), prova);
  }

  /** O aluno segue com a turma para o próximo livro, do começo. */
  public void seguir(int ciclo) {
    desde.put(ciclo, 1);
  }

  /** Desfaz a ida para o livro atual: o último dele volta a ser o anterior. */
  public void voltar() {
    if (desde.size() > 1) desde.remove(ultimoCiclo());
  }

  /** Os livros da turma que ele fez nesta passagem. */
  public Map<Integer, Integer> desdePorCiclo() {
    return Map.copyOf(desde);
  }

  public int desde() {
    return desde.get(ultimoCiclo());
  }

  public int ultimoCiclo() {
    return Collections.max(desde.keySet());
  }

  public boolean ativo() {
    return fim == null;
  }

  public long turmaId() {
    return turmaId;
  }

  public long alunoId() {
    return alunoId;
  }

  public long idiomaId() {
    return idiomaId;
  }

  public LocalDate inicio() {
    return inicio;
  }

  public LocalDate fim() {
    return fim;
  }

  public Saida saida() {
    return saida;
  }

  @Override
  public Registro registro() {
    return new Registro(
        "turmas", "vinculo", id.toString(), "alunos", alunoId, "", "/turmas/" + turmaId);
  }
}
