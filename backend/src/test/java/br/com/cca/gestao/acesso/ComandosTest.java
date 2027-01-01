package br.com.cca.gestao.acesso;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.cca.gestao.Aplicacao;
import br.com.cca.gestao.apoio.Banco;
import br.com.cca.gestao.compartilhado.Comando;
import org.junit.jupiter.api.Test;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;

/** Os comandos do terminal ligam o sistema sem a parte da rede, como no servidor de verdade. */
class ComandosTest {
  private static SpringApplicationBuilder semRede() {
    return new SpringApplicationBuilder(Aplicacao.class)
        .web(WebApplicationType.NONE)
        .initializers(new Banco());
  }

  @Test
  void ligamSemAParteDaRede() {
    try (var c = semRede().run()) {
      assertThat(c.getBeansOfType(Comando.class).values())
          .extracting(Comando::nome)
          .containsExactlyInAnyOrder(
              "criar-direcao", "liberar-direcao", "fazer-backup", "ensaiar-backup", "abrir-backup");
    }
  }

  @Test
  void oComandoChegaAoFim() {
    assertThatThrownBy(() -> semRede().run("liberar-direcao", "--email=ninguem@teste.local"))
        .hasMessageNotContaining("ApplicationContext");
  }
}
