package br.com.cca.gestao.paineis.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Version;
import java.time.LocalDate;

/** Escrito para a recepção: qualquer visitante lê. */
@Entity
public class AvisoTv implements Auditavel {
  /**
   * @param fim {@code null} fica até alguém apagar
   */
  public record Dados(String texto, LocalDate inicio, LocalDate fim) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private String texto;
  private LocalDate inicio;
  private LocalDate fim;

  @ForaDaAuditoria("a auditoria já diz quem")
  private String por;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected AvisoTv() {}

  public AvisoTv(Dados d, String por) {
    mudar(d, por);
  }

  public final void mudar(Dados d, String por) {
    texto = d.texto;
    inicio = d.inicio;
    fim = d.fim;
    this.por = por;
  }

  public boolean passaEm(LocalDate dia) {
    return !inicio.isAfter(dia) && (fim == null || !fim.isBefore(dia));
  }

  public Long id() {
    return id;
  }

  public Dados dados() {
    return new Dados(texto, inicio, fim);
  }

  public String por() {
    return por;
  }

  @Override
  public Registro registro() {
    return new Registro("tv", "aviso", id.toString(), null, null, "", "/paineis");
  }
}
