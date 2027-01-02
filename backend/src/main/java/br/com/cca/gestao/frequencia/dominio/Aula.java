package br.com.cca.gestao.frequencia.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import br.com.cca.gestao.compartilhado.auditoria.Sigiloso;
import br.com.cca.gestao.compartilhado.valor.Paginas;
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
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Aula dada: existe a partir da chamada salva. */
@Entity
public class Aula implements Auditavel {
  /** Como o aluno entregou a tarefa. Quem não foi conferido fica sem marcação e não conta. */
  public enum Entrega {
    FEZ,
    PARTE,
    NAO_FEZ
  }

  /**
   * O que o professor escreve sobre a aula.
   *
   * @param tarefa de casa, para a aula seguinte: instruções, páginas ou as duas coisas
   * @param tarefaUnidade diz em qual prova a tarefa conta
   */
  public record Conteudo(
      String conteudo,
      String atividades,
      String observacao,
      Paginas paginas,
      String tarefa,
      Paginas tarefaPaginas,
      Integer tarefaUnidade) {
    public boolean temTarefa() {
      return !tarefa.isEmpty() || tarefaPaginas != null;
    }
  }

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private long turmaId;

  @ForaDaAuditoria("acompanha a turma e a data")
  private int ciclo;

  private LocalDate data;
  private String conteudo;
  private String atividades;

  @Sigiloso private String observacao;

  @JdbcTypeCode(SqlTypes.JSON)
  private Paginas paginas;

  private String tarefa;

  @JdbcTypeCode(SqlTypes.JSON)
  private Paginas tarefaPaginas;

  private Integer tarefaUnidade;

  @ForaDaAuditoria("registrada por aluno, por quem grava")
  @ElementCollection
  @CollectionTable(name = "presenca", joinColumns = @JoinColumn(name = "aula_id"))
  @MapKeyColumn(name = "aluno_id")
  private Map<Long, Presenca> presencas = new HashMap<>();

  @ForaDaAuditoria("registrada por aluno, por quem grava")
  @ElementCollection
  @CollectionTable(name = "entrega", joinColumns = @JoinColumn(name = "aula_id"))
  @MapKeyColumn(name = "aluno_id")
  @Column(name = "situacao")
  @Enumerated(EnumType.STRING)
  private Map<Long, Entrega> entregas = new HashMap<>();

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private String por;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private Instant em;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Aula() {}

  public Aula(
      long turmaId,
      int ciclo,
      LocalDate data,
      Map<Long, Presenca> presencas,
      Conteudo c,
      String por) {
    this.turmaId = turmaId;
    this.ciclo = ciclo;
    this.data = data;
    this.presencas.putAll(presencas);
    this.por = por;
    this.em = Instant.now().truncatedTo(ChronoUnit.MICROS);
    escrever(c);
  }

  public final void escrever(Conteudo c) {
    conteudo = c.conteudo;
    atividades = c.atividades;
    observacao = c.observacao;
    paginas = c.paginas;
    tarefa = c.tarefa;
    tarefaPaginas = c.tarefaPaginas;
    tarefaUnidade = c.tarefaUnidade;
  }

  public Conteudo escrito() {
    return new Conteudo(
        conteudo, atividades, observacao, paginas, tarefa, tarefaPaginas, tarefaUnidade);
  }

  public void marcar(long alunoId, Presenca p) {
    presencas.put(alunoId, p);
  }

  /** Quem já saiu da turma mantém o que foi conferido. */
  public void conferir(Collection<Long> alunos, Map<Long, Entrega> novas) {
    entregas.keySet().removeIf(a -> alunos.contains(a) && !novas.containsKey(a));
    entregas.putAll(novas);
  }

  public Map<Long, Presenca> presencas() {
    return Map.copyOf(presencas);
  }

  public Map<Long, Entrega> entregas() {
    return Map.copyOf(entregas);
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

  public LocalDate data() {
    return data;
  }

  public String por() {
    return por;
  }

  public Instant em() {
    return em;
  }

  @Override
  public Registro registro() {
    return new Registro("frequencia", "aula", id.toString(), null, null, data.toString(), rota());
  }

  /** O registro da presença ou da tarefa de um aluno. */
  public Registro registroDe(long alunoId) {
    return new Registro(
        "frequencia", "aula", id.toString(), "alunos", alunoId, data.toString(), rota());
  }

  private String rota() {
    return "/frequencia/" + turmaId + "/" + data;
  }
}
