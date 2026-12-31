package br.com.cca.gestao.matriculas.aplicacao;

import br.com.cca.gestao.configuracao.aplicacao.ContratoDaEscola;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/**
 * Os prazos e valores de um contrato, em centavos.
 *
 * @param parcela a do modelo, não importa o que venha na chamada
 */
public record Condicoes(
    @NotNull @Min(1) @Max(2000) Integer cargaHoraria,
    @NotNull @Min(1) @Max(60) Integer meses,
    @NotNull @Min(1) @Max(40) Integer horasSemana,
    @NotNull Boolean materialIncluso,
    @NotNull @Min(1) @Max(60) Integer parcelas,
    Integer parcela,
    @NotNull @Min(0) @Max(ContratoDaEscola.MAX_VALOR) Integer desconto,
    @NotNull @Min(1) @Max(31) Integer primeiroDia,
    @NotNull @Min(1) @Max(31) Integer dia,
    @NotNull @Min(0) @Max(ContratoDaEscola.MAX_VALOR) Integer material) {
  Condicoes com(int parcela) {
    return new Condicoes(
        cargaHoraria,
        meses,
        horasSemana,
        materialIncluso,
        parcelas,
        parcela,
        desconto,
        primeiroDia,
        dia,
        material);
  }

  long total() {
    return (long) parcelas * parcela;
  }

  int comDesconto() {
    return parcela - desconto;
  }
}
