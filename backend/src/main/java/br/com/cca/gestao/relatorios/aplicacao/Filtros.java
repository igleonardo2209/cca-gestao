package br.com.cca.gestao.relatorios.aplicacao;

import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.valor.Datas;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.regex.Pattern;

/**
 * O que a tela envia. Em branco é "todos".
 *
 * @param aluno começo do nome ou do código; por isso os filtros vão no corpo do pedido, e não no
 *     endereço, que fica em registros
 */
public record Filtros(
    @Size(max = MAX) String ano,
    @Size(max = MAX) String de,
    @Size(max = MAX) String ate,
    @Size(max = MAX) String idioma,
    @Size(max = MAX) String nivel,
    @Size(max = MAX) String turma,
    @Size(max = MAX) String livro,
    @Size(max = MAX) String professor,
    @Size(max = MAX) String aluno,
    @Size(max = MAX) String min,
    @Size(max = MAX) String max,
    @Size(max = MAX) String situacao) {
  private static final int MAX = 120;
  private static final Pattern NUMERO = Pattern.compile("\\d{1,15}");
  private static final Pattern DECIMAL = Pattern.compile("-?\\d{1,6}(\\.\\d{1,6})?");

  record Periodo(LocalDate de, LocalDate ate) {}

  /** Sem datas, vale o ano escolhido ou o atual; com uma só, o resto do ano dela. */
  Periodo periodo() {
    LocalDate inicio = Datas.ler(de);
    LocalDate fim = Datas.ler(ate);
    Periodo p =
        new Periodo(
            inicio != null ? inicio : LocalDate.of(anoDe(fim), 1, 1),
            fim != null ? fim : LocalDate.of(anoDe(inicio), 12, 31));
    Falha.exigir(!p.de.isAfter(p.ate));
    return p;
  }

  private int anoDe(LocalDate outra) {
    if (outra != null) return outra.getYear();
    Integer escolhido = anoEscolhido();
    return escolhido == null ? Datas.hoje().getYear() : escolhido;
  }

  Integer anoEscolhido() {
    Long n = numero(ano);
    Falha.exigir(n == null || (n >= 1900 && n < 2200));
    return n == null ? null : n.intValue();
  }

  static boolean vazio(String v) {
    return v == null || v.isBlank();
  }

  static Long numero(String v) {
    if (vazio(v)) return null;
    Falha.exigir(NUMERO.matcher(v).matches());
    return Long.valueOf(v);
  }

  static Double decimal(String v) {
    if (vazio(v)) return null;
    Falha.exigir(DECIMAL.matcher(v).matches());
    return Double.valueOf(v);
  }

  /** Sem nome de aluno em registro que imprima o objeto. */
  @Override
  public String toString() {
    return "Filtros[…]";
  }
}
