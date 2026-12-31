package br.com.cca.gestao.notificacoes;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.notificacoes.aplicacao.AoVivo;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.test.web.server.LocalServerPort;

/** Fechar a aba no instante em que chega um aviso é rotina, e não falha do servidor. */
@ExtendWith(OutputCaptureExtension.class)
class AbaFechadaTest extends ComServidor {
  private static final int VEZES = 400;

  @LocalServerPort private int porta;
  @Autowired private AoVivo aoVivo;

  @Test
  void fecharAAbaDuranteUmAvisoNaoViraErro(CapturedOutput saida) throws Exception {
    Cliente p = como(Cargo.PROFESSOR);
    String cookies =
        p.cookies.entrySet().stream()
            .map(c -> c.getKey() + "=" + c.getValue())
            .collect(Collectors.joining("; "));
    for (int i = 0; i < VEZES; i++) {
      try (Socket aba = new Socket("localhost", porta)) {
        aba.setSoLinger(true, 0);
        aba.getOutputStream()
            .write(
                ("GET /api/notificacoes/ao-vivo HTTP/1.1\r\nHost: localhost\r\nCookie: "
                        + cookies
                        + "\r\n\r\n")
                    .getBytes(StandardCharsets.US_ASCII));
        String lido = "";
        while (!lido.contains(":ligado")) lido += (char) aba.getInputStream().read();
        // Vários avisos no exato momento em que ela fecha.
        for (int n = 0; n < 40; n++)
          for (AoVivo.Tela t : aoVivo.todas()) Thread.startVirtualThread(t::mudou);
      }
      for (int n = 0; n < 40; n++)
        for (AoVivo.Tela t : aoVivo.todas()) Thread.startVirtualThread(t::mudou);
    }
    for (int i = 0; i < 100 && !aoVivo.todas().isEmpty(); i++) {
      aoVivo.todas().forEach(AoVivo.Tela::mudou);
      Thread.sleep(20);
    }
    assertThat(aoVivo.todas()).isEmpty();
    assertThat(p.get("/api/notificacoes").status()).isEqualTo(200);
    // Quem some no mesmo milissegundo em que conectou faz o Tomcat anotar "Error reading request,
    // ignored": ele descarta o pedido e segue. Fora isso, nenhum erro.
    assertThat(saida).doesNotContain("Exception in thread");
    assertThat(saida.toString().lines().filter(l -> l.contains(" ERROR ")))
        .allMatch(l -> l.endsWith("Error reading request, ignored"));
  }
}
