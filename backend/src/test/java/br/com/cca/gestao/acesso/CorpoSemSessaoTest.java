package br.com.cca.gestao.acesso;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.ComServidor;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.Socket;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.boot.test.web.server.LocalServerPort;

/** Quem não entrou é recusado antes de o servidor ler o que ele manda. */
class CorpoSemSessaoTest extends ComServidor {
  @LocalServerPort private int aqui;

  @ParameterizedTest
  @CsvSource({
    "POST, /api/arquivos, multipart/form-data; boundary=x",
    "PUT, /api/conta/dois-fatores, application/x-www-form-urlencoded",
    "DELETE, /api/conta/sessoes, application/x-www-form-urlencoded",
    "POST, /api/alunos, application/x-www-form-urlencoded",
    "POST, /api/alunos, application/json",
  })
  void recusaSemEsperarOCorpo(String metodo, String rota, String tipo) throws Exception {
    try (Socket s = new Socket("localhost", aqui)) {
      s.setSoTimeout(5_000);
      // Promete 9 MB e manda só o começo: quem lê o corpo fica esperando o resto.
      s.getOutputStream()
          .write(
              (metodo
                      + " "
                      + rota
                      + " HTTP/1.1\r\nHost: localhost\r\nContent-Type: "
                      + tipo
                      + "\r\nContent-Length: 9000000\r\n\r\n--x\r\n")
                  .getBytes());
      var linha = new BufferedReader(new InputStreamReader(s.getInputStream())).readLine();
      assertThat(linha).startsWith("HTTP/1.1 403");
    }
  }
}
