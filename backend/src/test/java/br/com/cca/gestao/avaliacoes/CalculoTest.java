package br.com.cca.gestao.avaliacoes;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.avaliacoes.dominio.Calculo;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.NotaCriterio;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.Peca;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoLivro;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoProva;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.SituacaoLivro;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.SituacaoProva;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

class CalculoTest {
  private static BigDecimal n(String v) {
    return v == null ? null : new BigDecimal(v);
  }

  private static Peca peca(String maximo, String peso, String melhor) {
    return new Peca(n(maximo), n(peso), n(melhor));
  }

  private static NotaCriterio criterio(String pontos, Peca... p) {
    return Calculo.criterio("x", null, n(pontos), List.of(p));
  }

  private static NotaCriterio nota(String valor, String minimo) {
    return new NotaCriterio("x", n(minimo), n(valor), valor != null);
  }

  private static SituacaoProva prova(NotaCriterio... l) {
    return Calculo.prova(List.of(l), n("60")).situacao();
  }

  @Test
  void converteEPonderaAsAvaliacoesDoMesmoCriterio() {
    assertThat(criterio("25", peca("10", "1", "8")).valor()).isEqualTo("20");
    var duas = criterio("20", peca("10", "1", "10"), peca("20", "3", "10"));
    assertThat(duas.valor()).isEqualTo("12.5");
    assertThat(duas.completa()).isTrue();
    var falta = criterio("20", peca("10", "1", "10"), peca("20", "3", null));
    assertThat(falta.valor()).isEqualTo("20");
    assertThat(falta.completa()).isFalse();
  }

  @Test
  void arredondaUmaVezSoEAMetadeSobe() {
    assertThat(criterio("25", peca("3", "1", "1")).valor()).isEqualTo("8.33");
    assertThat(criterio("25", peca("3", "1", "2")).valor()).isEqualTo("16.67");
    // 1,005 em ponto flutuante viraria 1,00.
    assertThat(criterio("1", peca("1000", "1", "1005")).valor()).isEqualTo("1.01");
    // Três terços de pesos diferentes são exatamente um inteiro.
    assertThat(
            criterio("25", peca("3", "1", "3"), peca("7", "3", "7"), peca("9", "0.7", "9")).valor())
        .isEqualTo("25");
  }

  @Test
  void oLimiteExatoPassa() {
    assertThat(prova(nota("16", "16"), nota("44", null))).isEqualTo(SituacaoProva.ATINGIU);
    assertThat(prova(nota("16", "16"), nota("43.99", null))).isEqualTo(SituacaoProva.RECUPERACAO);
    assertThat(prova(nota("15.99", "16"), nota("75", null))).isEqualTo(SituacaoProva.RECUPERACAO);
  }

  @Test
  void notaQueFaltaNaoValeZero() {
    assertThat(prova(nota("20", "16"), nota(null, null))).isEqualTo(SituacaoProva.PARCIAL);
    assertThat(prova(nota("10", "16"), nota(null, null))).isEqualTo(SituacaoProva.RECUPERACAO);
    assertThat(prova(nota(null, null))).isEqualTo(SituacaoProva.SEM_NOTAS);
    // Zero lançado é nota.
    assertThat(prova(nota("0", null))).isEqualTo(SituacaoProva.RECUPERACAO);
  }

  @Test
  void aMediaDoLivroUsaSoProvasCompletas() {
    var completa = new ResultadoProva(n("80"), true, SituacaoProva.ATINGIU, List.of());
    var outra = new ResultadoProva(n("71"), true, SituacaoProva.ATINGIU, List.of());
    var parcial = new ResultadoProva(n("20"), false, SituacaoProva.PARCIAL, List.of());
    var fora = new ResultadoProva(null, false, SituacaoProva.DISPENSADA, List.of());
    assertThat(Calculo.livro(List.of(completa, outra)))
        .isEqualTo(new ResultadoLivro(n("75.5"), false, SituacaoLivro.MEDIA_ATINGIDA));
    assertThat(Calculo.livro(List.of(completa, parcial)))
        .isEqualTo(new ResultadoLivro(n("80"), true, SituacaoLivro.EM_ANDAMENTO));
    assertThat(Calculo.livro(List.of(fora, completa)))
        .isEqualTo(new ResultadoLivro(n("80"), false, SituacaoLivro.MEDIA_ATINGIDA));
  }

  @Test
  void tarefaFeitaEmParteValeMetade() {
    assertThat(Calculo.tarefas(3, 1, 0, n("15"))).isEqualTo("13.13");
    assertThat(Calculo.tarefas(0, 0, 4, n("15"))).isEqualTo("0");
  }
}
