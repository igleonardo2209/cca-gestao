package br.com.cca.gestao.avaliacoes.dominio;

import br.com.cca.gestao.compartilhado.valor.Decimais;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Objects;

/**
 * Regras de nota da escola (DECISIONS.md, D09). A conta é exata: só o resultado é arredondado, para
 * as duas casas do boletim.
 */
public final class Calculo {
  public enum SituacaoProva {
    SEM_NOTAS,
    PARCIAL,
    ATINGIU,
    RECUPERACAO,
    /** De antes de o aluno entrar na turma. */
    DISPENSADA
  }

  public enum SituacaoLivro {
    SEM_NOTAS,
    EM_ANDAMENTO,
    EM_RECUPERACAO,
    MEDIA_ATINGIDA
  }

  /**
   * @param melhor a maior entre a original e as recuperações; {@code null} sem nota
   */
  public record Peca(BigDecimal maximo, BigDecimal peso, BigDecimal melhor) {}

  /**
   * @param completa todas as avaliações do critério têm nota
   */
  public record NotaCriterio(String nome, BigDecimal minimo, BigDecimal valor, boolean completa) {}

  /**
   * @param total soma dos critérios já lançados
   * @param abaixo critérios que ficaram abaixo do mínimo deles
   */
  public record ResultadoProva(
      BigDecimal total, boolean completa, SituacaoProva situacao, List<String> abaixo) {
    public boolean dispensada() {
      return situacao == SituacaoProva.DISPENSADA;
    }

    /** Sem nenhuma nota e de antes da entrada do aluno, não é cobrada. */
    public ResultadoProva dispensar() {
      return situacao == SituacaoProva.SEM_NOTAS
          ? new ResultadoProva(null, false, SituacaoProva.DISPENSADA, List.of())
          : this;
    }
  }

  /**
   * @param media das provas completas
   * @param parcial ainda faltam provas ou notas
   */
  public record ResultadoLivro(BigDecimal media, boolean parcial, SituacaoLivro situacao) {}

  private Calculo() {}

  /**
   * Avaliações do mesmo critério viram uma nota só, ponderada pelo peso e convertida para os pontos
   * dele.
   */
  public static NotaCriterio criterio(
      String nome, BigDecimal minimo, BigDecimal pontos, List<Peca> pecas) {
    List<Peca> lancadas = pecas.stream().filter(p -> p.melhor != null).toList();
    BigDecimal valor = null;
    if (!lancadas.isEmpty()) {
      // Soma de frações com o mesmo denominador, para dividir uma vez só.
      BigDecimal soma = BigDecimal.ZERO;
      BigDecimal divisor = BigDecimal.ONE;
      BigDecimal pesos = BigDecimal.ZERO;
      for (Peca p : lancadas) {
        soma = soma.multiply(p.maximo).add(p.melhor.multiply(p.peso).multiply(divisor));
        divisor = divisor.multiply(p.maximo);
        pesos = pesos.add(p.peso);
      }
      valor = dividir(soma.multiply(pontos), divisor.multiply(pesos));
    }
    return new NotaCriterio(
        nome, minimo, valor, !pecas.isEmpty() && lancadas.size() == pecas.size());
  }

  /** Fez vale 1, em parte vale metade e não fez vale zero. */
  public static BigDecimal tarefas(long feitas, long parte, long naoFeitas, BigDecimal pontos) {
    return dividir(
        BigDecimal.valueOf(2 * feitas + parte).multiply(pontos),
        BigDecimal.valueOf(2 * (feitas + parte + naoFeitas)));
  }

  /** Critério abaixo do mínimo já põe em recuperação; o total só é julgado com a prova completa. */
  public static ResultadoProva prova(List<NotaCriterio> notas, BigDecimal mediaMinima) {
    if (notas.stream().allMatch(n -> n.valor == null))
      return new ResultadoProva(null, false, SituacaoProva.SEM_NOTAS, List.of());
    BigDecimal total =
        Decimais.limpo(
            notas.stream()
                .map(NotaCriterio::valor)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add));
    boolean completa = notas.stream().allMatch(NotaCriterio::completa);
    List<String> abaixo =
        notas.stream()
            .filter(n -> n.completa && n.minimo != null && n.valor.compareTo(n.minimo) < 0)
            .map(NotaCriterio::nome)
            .toList();
    SituacaoProva s =
        !abaixo.isEmpty() || (completa && total.compareTo(mediaMinima) < 0)
            ? SituacaoProva.RECUPERACAO
            : completa ? SituacaoProva.ATINGIU : SituacaoProva.PARCIAL;
    return new ResultadoProva(total, completa, s, abaixo);
  }

  /** Prova dispensada não falta nem entra na média. */
  public static ResultadoLivro livro(List<ResultadoProva> todas) {
    List<ResultadoProva> provas = todas.stream().filter(p -> !p.dispensada()).toList();
    List<BigDecimal> completas =
        provas.stream().filter(ResultadoProva::completa).map(ResultadoProva::total).toList();
    boolean parcial = completas.size() < provas.size();
    SituacaoLivro s;
    if (provas.stream().anyMatch(p -> p.situacao == SituacaoProva.RECUPERACAO))
      s = SituacaoLivro.EM_RECUPERACAO;
    else if (provas.stream().allMatch(p -> p.situacao == SituacaoProva.SEM_NOTAS))
      s = SituacaoLivro.SEM_NOTAS;
    else s = parcial ? SituacaoLivro.EM_ANDAMENTO : SituacaoLivro.MEDIA_ATINGIDA;
    return new ResultadoLivro(media(completas), parcial, s);
  }

  /** {@code null} sem nenhum valor. */
  public static BigDecimal media(List<BigDecimal> valores) {
    if (valores.isEmpty()) return null;
    return dividir(
        valores.stream().reduce(BigDecimal.ZERO, BigDecimal::add),
        BigDecimal.valueOf(valores.size()));
  }

  private static BigDecimal dividir(BigDecimal a, BigDecimal b) {
    return Decimais.limpo(a.divide(b, 2, RoundingMode.HALF_UP));
  }
}
