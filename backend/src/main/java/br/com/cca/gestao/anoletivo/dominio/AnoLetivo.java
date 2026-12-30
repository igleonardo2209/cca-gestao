package br.com.cca.gestao.anoletivo.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Version;
import java.time.LocalDate;

@Entity
public class AnoLetivo implements Auditavel {
  @Id private int ano;
  private LocalDate inicio;
  private LocalDate fim;

  /** Vazia até a primeira gravação: é assim que o repositório sabe que o ano é novo. */
  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private Integer versao;

  protected AnoLetivo() {}

  public AnoLetivo(int ano, LocalDate inicio, LocalDate fim) {
    this.ano = ano;
    mudar(inicio, fim);
  }

  public final void mudar(LocalDate inicio, LocalDate fim) {
    this.inicio = inicio;
    this.fim = fim;
  }

  public int ano() {
    return ano;
  }

  public LocalDate inicio() {
    return inicio;
  }

  public LocalDate fim() {
    return fim;
  }

  @Override
  public Registro registro() {
    return new Registro(
        "avaliacoes", "ano", String.valueOf(ano), null, null, String.valueOf(ano), "/ano-letivo");
  }
}
