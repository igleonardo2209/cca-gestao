package br.com.cca.gestao.thematic.dominio;

import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.valor.Decimais;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.stream.Stream;

/** Os quatro critérios de um aluno. Juntos ou nenhum: sem um deles, a soma pareceria baixa. */
@Embeddable
public record Criterios(
    BigDecimal fala, BigDecimal desenvoltura, BigDecimal criatividade, BigDecimal capricho) {
  private static final int QUANTOS = 4;

  /** Na ordem da tela, até um quarto dos pontos do livro em cada um. */
  public static Criterios de(List<BigDecimal> l, BigDecimal pontos) {
    BigDecimal maximo = pontos.divide(BigDecimal.valueOf(QUANTOS), 2, RoundingMode.HALF_UP);
    Falha.exigir(l.size() == QUANTOS && l.stream().allMatch(v -> Decimais.nota(v, maximo)));
    return new Criterios(l.get(0), l.get(1), l.get(2), l.get(3));
  }

  public List<BigDecimal> lista() {
    return Stream.of(fala, desenvoltura, criatividade, capricho).map(Decimais::limpo).toList();
  }

  /** A nota que vai para o boletim. Um quarto arredondado para cima não passa do total. */
  public BigDecimal soma(BigDecimal pontos) {
    return fala.add(desenvoltura).add(criatividade).add(capricho).min(pontos);
  }

  /** Zero nos quatro é de quem não apresentou. */
  public boolean apresentou() {
    return lista().stream().anyMatch(v -> v.signum() > 0);
  }
}
