package br.com.cca.gestao.thematic.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;

/** A Thematic Class de uma turma em um dia (D80). */
@Entity
public class Thematic implements Auditavel {
  /**
   * @param provas unidades que recebem a nota, na ordem do livro
   */
  public record Dados(LocalDate data, String tema, List<String> provas) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private long turmaId;

  @ForaDaAuditoria("acompanha a primeira nota")
  private Integer ciclo;

  private LocalDate data;
  private String tema;
  private List<String> provas = List.of();

  @ForaDaAuditoria("acompanha a primeira nota")
  private Integer pontos;

  @ForaDaAuditoria("as notas têm registro próprio, por aluno")
  @ElementCollection
  @CollectionTable(name = "nota_thematic", joinColumns = @JoinColumn(name = "thematic_id"))
  @MapKeyColumn(name = "aluno_id")
  @Fetch(FetchMode.SUBSELECT)
  private Map<Long, Criterios> notas = new HashMap<>();

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private String por;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private Instant em;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Thematic() {}

  public Thematic(long turmaId, Dados d, String por) {
    this.turmaId = turmaId;
    this.por = por;
    this.em = Instant.now().truncatedTo(ChronoUnit.MICROS);
    mudar(d);
  }

  public final void mudar(Dados d) {
    data = d.data;
    tema = d.tema;
    if (!provas.equals(d.provas)) provas = List.copyOf(d.provas);
  }

  /**
   * @param cada pontos no Champions por apresentação, se esta for a primeira nota
   */
  public void anotar(Map<Long, Criterios> novas, int ciclo, int cada) {
    notas.keySet().retainAll(novas.keySet());
    novas.forEach((aluno, c) -> {
      Criterios antes = notas.get(aluno);
      if (antes == null || !antes.lista().equals(c.lista())) notas.put(aluno, c);
    });
    if (notas.isEmpty()) {
      this.ciclo = null;
      this.pontos = null;
    } else {
      this.ciclo = ciclo;
      if (this.pontos == null) this.pontos = cada;
    }
  }

  public Long id() {
    return id;
  }

  public long turmaId() {
    return turmaId;
  }

  /** {@code null} enquanto não há nota: vale o livro do dia. */
  public Integer ciclo() {
    return ciclo;
  }

  public Dados dados() {
    return new Dados(data, tema, provas);
  }

  public Integer pontos() {
    return pontos;
  }

  public Map<Long, Criterios> notas() {
    return Map.copyOf(notas);
  }

  /** Zero nos quatro critérios é de quem não apresentou. */
  public List<Long> quemApresentou() {
    return notas.entrySet().stream()
        .filter(n -> n.getValue().apresentou())
        .map(Map.Entry::getKey)
        .sorted()
        .toList();
  }

  public boolean temNotas() {
    return !notas.isEmpty();
  }

  public String por() {
    return por;
  }

  public Instant em() {
    return em;
  }

  /** Como a nota aparece nas telas de notas: só o tema não diria de onde ela vem. */
  public static String nomeNaNota(String tema) {
    return tema.isEmpty() ? "Thematic Class" : "Thematic Class: " + tema;
  }

  @Override
  public Registro registro() {
    return new Registro(
        "thematic",
        "thematic",
        id.toString(),
        null,
        null,
        tema.isEmpty() ? data.toString() : data + " · " + tema,
        "/thematic-class/" + id);
  }
}
