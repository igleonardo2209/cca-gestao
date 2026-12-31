package br.com.cca.gestao.compartilhado;

import java.util.List;
import org.springframework.boot.ApplicationArguments;

/**
 * Uma ação de quem tem acesso ao servidor, pelo terminal. O nome também vai em {@code Aplicacao}.
 */
public interface Comando {
  String nome();

  /** Devolve o que aparece no terminal, uma única vez: nunca passa pelo registro do sistema. */
  String executar(ApplicationArguments args) throws Exception;

  static String valor(ApplicationArguments args, String nome) {
    List<String> v = args.getOptionValues(nome);
    if (v == null || v.isEmpty() || v.getFirst().isBlank())
      throw new IllegalArgumentException("Faltou --" + nome + "=");
    // Terminal sem acentos troca cada letra acentuada por este sinal, e o nome ficaria errado.
    if (v.getFirst().contains("\uFFFD"))
      throw new IllegalArgumentException(
          "Terminal sem acentos: rode com LC_ALL=C.UTF-8 na frente.");
    return v.getFirst();
  }
}
