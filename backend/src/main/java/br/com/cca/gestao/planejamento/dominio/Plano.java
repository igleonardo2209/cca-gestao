package br.com.cca.gestao.planejamento.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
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
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** O que o professor pretende dar em uma aula. */
@Entity
public class Plano implements Auditavel {
  public enum Situacao {
    REGISTRADO,
    AJUSTE_SOLICITADO,
    AJUSTADO
  }

  public record Dados(String conteudo, String objetivos, String atividades, String material) {
    private List<Antes> diferencas(Dados novo) {
      List<Antes> l = new ArrayList<>();
      if (!conteudo.equals(novo.conteudo)) l.add(new Antes("conteudo", conteudo));
      if (!objetivos.equals(novo.objetivos)) l.add(new Antes("objetivos", objetivos));
      if (!atividades.equals(novo.atividades)) l.add(new Antes("atividades", atividades));
      if (!material.equals(novo.material)) l.add(new Antes("material", material));
      return l;
    }
  }

  @Embeddable
  public record Comentario(String texto, boolean pedeAjuste, String por, Instant em) {}

  public record Antes(String campo, String texto) {}

  @Embeddable
  public record Edicao(String por, Instant em, @JdbcTypeCode(SqlTypes.JSON) List<Antes> antes) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private long turmaId;
  private LocalDate data;
  private String conteudo;
  private String objetivos;
  private String atividades;
  private String material;

  @Enumerated(EnumType.STRING)
  private Situacao situacao = Situacao.REGISTRADO;

  @ForaDaAuditoria("ficam no próprio plano, com quem escreveu e quando")
  @ElementCollection
  @CollectionTable(name = "plano_comentario", joinColumns = @JoinColumn(name = "plano_id"))
  @OrderColumn(name = "ordem")
  private List<Comentario> comentarios = new ArrayList<>();

  @ForaDaAuditoria("os campos já são auditados")
  @ElementCollection
  @CollectionTable(name = "plano_edicao", joinColumns = @JoinColumn(name = "plano_id"))
  @OrderColumn(name = "ordem")
  private List<Edicao> edicoes = new ArrayList<>();

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private String por;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private Instant em;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Plano() {}

  public Plano(long turmaId, LocalDate data, Dados d, String por) {
    this.turmaId = turmaId;
    this.data = data;
    this.por = por;
    this.em = agora();
    escrever(d);
  }

  /**
   * @param vistos quantos comentários a pessoa leu: pedido que chegou enquanto ela escrevia
   *     continua em aberto
   * @return falso quando nada mudou
   */
  public boolean editar(Dados d, int vistos, String quem) {
    List<Antes> antes = dados().diferencas(d);
    if (antes.isEmpty()) return false;
    escrever(d);
    edicoes.add(new Edicao(quem, agora(), antes));
    if (situacao == Situacao.AJUSTE_SOLICITADO && vistos == comentarios.size())
      situacao = Situacao.AJUSTADO;
    return true;
  }

  private void escrever(Dados d) {
    conteudo = d.conteudo;
    objetivos = d.objetivos;
    atividades = d.atividades;
    material = d.material;
  }

  public void comentar(String texto, boolean pedeAjuste, String quem) {
    comentarios.add(new Comentario(texto, pedeAjuste, quem, agora()));
    if (pedeAjuste) situacao = Situacao.AJUSTE_SOLICITADO;
  }

  private static Instant agora() {
    return Instant.now().truncatedTo(ChronoUnit.MICROS);
  }

  public Dados dados() {
    return new Dados(conteudo, objetivos, atividades, material);
  }

  public long turmaId() {
    return turmaId;
  }

  public LocalDate data() {
    return data;
  }

  public Situacao situacao() {
    return situacao;
  }

  public List<Comentario> comentarios() {
    return List.copyOf(comentarios);
  }

  /** Da mais recente para a mais antiga. */
  public List<Edicao> edicoes() {
    return List.copyOf(edicoes).reversed();
  }

  public String por() {
    return por;
  }

  public Instant em() {
    return em;
  }

  @Override
  public Registro registro() {
    return new Registro(
        "planejamento",
        "plano",
        id.toString(),
        null,
        null,
        data.toString(),
        "/planejamento/" + turmaId + "/" + data);
  }
}
