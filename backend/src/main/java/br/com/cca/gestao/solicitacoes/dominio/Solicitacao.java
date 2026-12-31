package br.com.cca.gestao.solicitacoes.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import br.com.cca.gestao.compartilhado.auditoria.Sigiloso;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Set;

/** Um pedido de alguém da equipe a um setor. Encerrado, não reabre: faz-se outro. */
@Entity
public class Solicitacao implements Auditavel {
  public enum Tipo {
    PROVA,
    PAGINAS,
    MATERIAL,
    OUTRO;

    public boolean deImpressao() {
      return this == PROVA || this == PAGINAS;
    }
  }

  /** Quem pode receber. Professor não recebe: não tem setor. */
  public enum Setor {
    SECRETARIA(Cargo.SECRETARIA),
    COORDENACAO(Cargo.COORDENACAO, Cargo.COORDENACAO_PROFESSOR),
    DIRECAO(Cargo.DIRECAO, Cargo.ADMINISTRADOR);

    private final Set<Cargo> cargos;

    Setor(Cargo... cargos) {
      this.cargos = Set.of(cargos);
    }

    public Set<Cargo> cargos() {
      return cargos;
    }
  }

  public enum Situacao {
    ABERTA,
    ANDAMENTO,
    CONCLUIDA,
    RECUSADA,
    /** Desistência de quem pediu. */
    CANCELADA;

    public boolean emAberto() {
      return this == ABERTA || this == ANDAMENTO;
    }
  }

  /**
   * @param prova as unidades dela, como "1-2"
   * @param paginas como foi digitado: "1, 3-5"
   */
  public record Dados(
      Tipo tipo,
      Setor setor,
      Long livroId,
      String prova,
      String paginas,
      Integer copias,
      Long turmaId,
      String assunto,
      String detalhe,
      LocalDate prazo,
      boolean urgente) {
    /** Texto livre pode citar um aluno. */
    @Override
    public String toString() {
      return "Solicitacao.Dados[" + tipo + "]";
    }
  }

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Enumerated(EnumType.STRING)
  private Tipo tipo;

  @Enumerated(EnumType.STRING)
  private Setor setor;

  private Long livroId;
  private String prova;
  private String paginas;
  private Integer copias;
  private Long turmaId;

  @Sigiloso private String assunto;
  @Sigiloso private String detalhe;

  private LocalDate prazo;
  private boolean urgente;

  @Enumerated(EnumType.STRING)
  private Situacao situacao;

  private boolean finalizada;

  @ForaDaAuditoria("a auditoria já diz quem")
  private long autorId;

  @ForaDaAuditoria("a auditoria já diz quem")
  private String por;

  @ForaDaAuditoria("a auditoria já diz quando")
  private Instant em;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Solicitacao() {}

  public Solicitacao(Dados d, long autorId, String por, Instant em) {
    tipo = d.tipo;
    setor = d.setor;
    livroId = d.livroId;
    prova = d.prova;
    paginas = d.paginas;
    copias = d.copias;
    turmaId = d.turmaId;
    assunto = d.assunto;
    detalhe = d.detalhe;
    prazo = d.prazo;
    urgente = d.urgente;
    situacao = Situacao.ABERTA;
    this.autorId = autorId;
    this.por = por;
    this.em = em;
  }

  public void mudar(Situacao nova) {
    if (!situacao.emAberto() || situacao == nova) throw new Falha(409, "solicitacao_mudou");
    situacao = nova;
  }

  /** Quem pediu viu o resultado. A situação continua dizendo como o pedido terminou. */
  public void finalizar() {
    if (!podeFinalizar()) throw new Falha(409, "solicitacao_mudou");
    finalizada = true;
  }

  public boolean podeFinalizar() {
    return !finalizada && (situacao == Situacao.CONCLUIDA || situacao == Situacao.RECUSADA);
  }

  /** Só quem fez e o setor que recebe veem; a direção vê e atende todas. */
  public boolean visivelPara(long colaboradorId, Cargo cargo) {
    return autorId == colaboradorId || atendidaPor(cargo);
  }

  public boolean atendidaPor(Cargo cargo) {
    return cargo.total() || setor.cargos().contains(cargo);
  }

  public Long id() {
    return id;
  }

  public Dados dados() {
    return new Dados(
        tipo, setor, livroId, prova, paginas, copias, turmaId, assunto, detalhe, prazo, urgente);
  }

  public Situacao situacao() {
    return situacao;
  }

  public boolean finalizada() {
    return finalizada;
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

  /** O assunto fica fora: é texto livre, e a auditoria não se apaga. */
  @Override
  public Registro registro() {
    return new Registro(
        "solicitacoes",
        "solicitacao",
        id.toString(),
        null,
        null,
        prova == null ? paginas : prova,
        "/solicitacoes/" + id);
  }
}
