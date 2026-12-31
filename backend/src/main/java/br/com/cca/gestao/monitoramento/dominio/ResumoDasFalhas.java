package br.com.cca.gestao.monitoramento.dominio;

import java.time.LocalDate;
import java.util.List;

/**
 * O cartão do dashboard.
 *
 * @param incidentes em aberto e sem ninguém cuidando
 * @param resolvidos nos meses do gráfico
 * @param meses os últimos doze, do mais antigo para o atual
 */
public record ResumoDasFalhas(
    long incidentes, long emAndamento, long resolvidos, List<NoMes> meses) {
  /**
   * @param mes o primeiro dia dele
   */
  public record NoMes(LocalDate mes, long resolvidos) {}
}
