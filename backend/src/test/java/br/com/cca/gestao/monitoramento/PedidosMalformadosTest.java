package br.com.cca.gestao.monitoramento;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

/**
 * Achados do teste de ataque da Fase 8: pedido estranho é recusado, nunca vira falha do sistema.
 */
@ExtendWith(OutputCaptureExtension.class)
class PedidosMalformadosTest extends ComServidor {
  @Test
  void textoQueNenhumTecladoProduz(CapturedOutput saida) {
    for (String mau : List.of("\\ud800", "a\\udc00b", "a\\u0000b")) {
      String senha = "{\"email\":\"ninguem@teste.local\",\"senha\":\"" + mau + "\"}";
      assertThat(navegador().pedir("POST", "/api/sessao", senha).status()).as(mau).isEqualTo(400);
      Cliente c = como(Cargo.SECRETARIA);
      String conta = "{\"email\":\"" + mau + "\",\"senha\":\"x\"}";
      assertThat(navegador().pedir("POST", "/api/sessao", conta).status()).as(mau).isEqualTo(400);
      assertThat(c.pedir("POST", "/api/conta/dois-fatores", "{\"senha\":\"" + mau + "\"}").status())
          .as(mau)
          .isEqualTo(400);
    }
    // Letra fora do comum, mas inteira, continua valendo.
    assertThat(
            navegador()
                .pedir("POST", "/api/sessao", "{\"email\":\"a@b.c\",\"senha\":\"\\ud83d\\ude00ç\"}")
                .status())
        .isEqualTo(401);
    assertThat(saida).doesNotContain(" ERROR ");
  }

  @Test
  void enderecoMalformado(CapturedOutput saida) {
    Cliente c = como(Cargo.DIRECAO);
    for (String rota :
        List.of("/api/riscos?=&turma=1", "/api/reposicoes?=", "/api/painel/graficos?periodo=180&="))
      assertThat(c.get(rota).status()).as(rota).isEqualTo(400);
    assertThat(navegador().get("/api/riscos?=").status()).isIn(400, 401);
    assertThat(saida).doesNotContain(" ERROR ");
  }
}
