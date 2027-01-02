package br.com.cca.gestao.paineis.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Version;

/** O que passa na TV e por quanto tempo. Uma linha só, que já vem no banco. */
@Entity
public class AjusteTv implements Auditavel {
  public static final int UNICO = 1;

  /**
   * @param idade mostra a de quem faz aniversário, alunos e equipe
   * @param segundos tempo de cada tela antes de passar para a próxima
   */
  public record Dados(
      boolean aniversariantes,
      boolean avisos,
      boolean champions,
      boolean eventos,
      boolean idade,
      int segundos) {}

  @Id
  @ForaDaAuditoria("é sempre a mesma linha")
  private int id;

  private boolean aniversariantes;
  private boolean avisos;
  private boolean champions;
  private boolean eventos;
  private boolean idade;
  private int segundos;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected AjusteTv() {}

  public void mudar(Dados d) {
    aniversariantes = d.aniversariantes;
    avisos = d.avisos;
    champions = d.champions;
    eventos = d.eventos;
    idade = d.idade;
    segundos = d.segundos;
  }

  public Dados dados() {
    return new Dados(aniversariantes, avisos, champions, eventos, idade, segundos);
  }

  @Override
  public Registro registro() {
    return new Registro("tv", "tv", "" + id, null, null, "", "/paineis");
  }
}
