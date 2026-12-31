package br.com.cca.gestao.documentos.aplicacao;

import static br.com.cca.gestao.documentos.aplicacao.Certificados.nomeDoNivel;
import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class CertificadosTest {
  @Test
  void oNivelSaiNoIdiomaDoCurso() {
    assertThat(nomeDoNivel("B2.1", "Inglês")).isEqualTo("Upper Intermediate");
    assertThat(nomeDoNivel("Pre-A1", "Inglês")).isEqualTo("Starter");
    assertThat(nomeDoNivel("A2", "Espanhol")).isEqualTo("Elemental");
    assertThat(nomeDoNivel("Kids", "Inglês")).isNull();
    assertThat(nomeDoNivel(null, "Espanhol")).isNull();
  }
}
