package br.com.cca.gestao.equipe.aplicacao;

import br.com.cca.gestao.compartilhado.valor.Horario;
import java.time.LocalDate;
import java.util.List;

/**
 * O que as turmas precisam saber de quem vai dar aula.
 *
 * @param disponibilidade vazia quando a escola não cadastrou: não quer dizer indisponível
 */
public record Professor(
    long id,
    String nome,
    boolean ativo,
    List<String> idiomas,
    List<Horario> disponibilidade,
    List<Ausencia> ausencias) {
  /**
   * @param tipo FALTA, ATRASO, FERIAS ou AFASTAMENTO
   */
  public record Ausencia(String tipo, LocalDate inicio, LocalDate fim) {}
}
