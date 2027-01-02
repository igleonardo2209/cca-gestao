package br.com.cca.gestao.frequencia.aplicacao;

import br.com.cca.gestao.frequencia.infra.Contagens.Conta;

/**
 * @param percentual presenças entre presenças e faltas, de 0 a 100; {@code null} sem aulas. Falta
 *     justificada fica fora
 */
public record Totais(
    long presencas, long faltas, long justificadas, Double percentual, boolean alerta) {
  public static final Totais NENHUM = new Totais(0, 0, 0, null, false);

  static Totais de(Conta c, int limite) {
    long base = c.presencas() + c.faltas();
    Double percentual = base == 0 ? null : c.presencas() * 100.0 / base;
    return new Totais(
        c.presencas(),
        c.faltas(),
        c.justificadas(),
        percentual,
        percentual != null && percentual < limite);
  }
}
