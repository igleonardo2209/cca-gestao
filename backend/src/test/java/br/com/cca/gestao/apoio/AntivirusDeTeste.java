package br.com.cca.gestao.apoio;

import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

/** Fala como o ClamAV e acusa quem traz {@link #MARCA}. */
public final class AntivirusDeTeste {
  public static final String MARCA = "VIRUS-DE-TESTE";
  public static volatile boolean foraDoAr;
  public static final int PORTA = ligar();

  private AntivirusDeTeste() {}

  private static int ligar() {
    try {
      ServerSocket porta = new ServerSocket(0, 50, InetAddress.getLoopbackAddress());
      Thread.ofVirtual()
          .start(() -> {
            while (true)
              try (Socket s = porta.accept()) {
                if (!foraDoAr) responder(s);
              } catch (IOException e) {
                // O teste desistiu da conexão; a próxima é outra.
              }
          });
      return porta.getLocalPort();
    } catch (IOException e) {
      throw new IllegalStateException(e);
    }
  }

  private static void responder(Socket s) throws IOException {
    DataInputStream d = new DataInputStream(s.getInputStream());
    byte[] comando = d.readNBytes(10);
    if (!new String(comando, StandardCharsets.US_ASCII).equals("zINSTREAM\0")) return;
    ByteArrayOutputStream tudo = new ByteArrayOutputStream();
    for (int n = d.readInt(); n > 0; n = d.readInt()) tudo.write(d.readNBytes(n));
    boolean achou = tudo.toString(StandardCharsets.ISO_8859_1).contains(MARCA);
    s.getOutputStream()
        .write(
            (achou ? "stream: Teste FOUND\0" : "stream: OK\0").getBytes(StandardCharsets.US_ASCII));
  }
}
