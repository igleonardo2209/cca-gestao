package br.com.cca.gestao.compartilhado.valor;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class TextoTest {
  @ParameterizedTest
  @CsvSource({
    "Lara Souza Lima, Lara Souza",
    "Ana de Souza Reis, Ana de Souza",
    "Rui Dos Santos Melo, Rui Dos Santos",
    "Bia, Bia"
  })
  void doisNomes(String nome, String curto) {
    assertThat(Texto.doisNomes(nome)).isEqualTo(curto);
  }
}
