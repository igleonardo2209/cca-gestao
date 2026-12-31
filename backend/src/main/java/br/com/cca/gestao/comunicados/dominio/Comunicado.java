package br.com.cca.gestao.comunicados.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

@Entity
public class Comunicado implements Auditavel {
  public enum Prioridade {
    NORMAL,
    IMPORTANTE,
    URGENTE
  }

  public record Dados(
      String titulo, String conteudo, LocalDate publicacao, Prioridade prioridade) {}

  /** Mudança feita depois de publicado. */
  public record Edicao(String por, Instant em) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private String titulo;
  private String conteudo;
  private LocalDate publicacao;

  @Enumerated(EnumType.STRING)
  private Prioridade prioridade;

  @ForaDaAuditoria("a auditoria já diz quem")
  private long autorId;

  @ForaDaAuditoria("a auditoria já diz quem")
  private String por;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private String editadoPor;

  @ForaDaAuditoria("a auditoria já diz quem e quando")
  private Instant editadoEm;

  @ForaDaAuditoria("registrado como exclusão")
  private String excluidoPor;

  @ForaDaAuditoria("registrado como exclusão")
  private Instant excluidoEm;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Comunicado() {}

  public Comunicado(Dados d, long autorId, String por) {
    gravar(d);
    this.autorId = autorId;
    this.por = por;
  }

  private void gravar(Dados d) {
    titulo = d.titulo;
    conteudo = d.conteudo;
    publicacao = d.publicacao;
    prioridade = d.prioridade;
  }

  /** Mudar o que já saiu fica marcado, e quem tinha lido precisa confirmar de novo. */
  public void mudar(Dados d, String quem, LocalDate hoje) {
    boolean jaSaiu = publicado(hoje);
    gravar(d);
    if (!jaSaiu) return;
    editadoPor = quem;
    editadoEm = Instant.now().truncatedTo(ChronoUnit.MICROS);
  }

  /** Sai das telas; o registro fica. */
  public void excluir(String quem) {
    excluidoPor = quem;
    excluidoEm = Instant.now().truncatedTo(ChronoUnit.MICROS);
  }

  public boolean publicado(LocalDate hoje) {
    return !publicacao.isAfter(hoje);
  }

  /** Quem leu antes da edição viu outro texto. */
  public boolean mudouDepoisDe(Instant leitura) {
    return leitura != null && editadoEm != null && leitura.isBefore(editadoEm);
  }

  public Long id() {
    return id;
  }

  public Dados dados() {
    return new Dados(titulo, conteudo, publicacao, prioridade);
  }

  public long autorId() {
    return autorId;
  }

  public String por() {
    return por;
  }

  public Edicao edicao() {
    return editadoEm == null ? null : new Edicao(editadoPor, editadoEm);
  }

  @Override
  public Registro registro() {
    return new Registro(
        "comunicados", "comunicado", id.toString(), null, null, titulo, "/comunicados/" + id);
  }
}
