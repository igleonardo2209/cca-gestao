package br.com.cca.gestao.arquivos.infra;

import java.io.DataOutputStream;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Conversa com o ClamAV. Sem resposta dele, nada entra. */
@Component
public class Antivirus {
  public enum Resultado {
    LIMPO,
    PERIGOSO,
    FORA_DO_AR
  }

  private static final Logger LOG = LoggerFactory.getLogger(Antivirus.class);
  private static final int BLOCO = 64 * 1024;
  private static final int CONECTAR_MS = 3_000;
  private static final int RESPONDER_MS = 30_000;
  private static final int MAX_RESPOSTA = 1_024;

  private final String maquina;
  private final int porta;

  Antivirus(@Value("${cca.antivirus}") String endereco) {
    if (endereco.equals("desligado")) {
      LOG.warn("Antivírus desligado: só serve para desenvolver");
      maquina = null;
      porta = 0;
      return;
    }
    int dois = endereco.lastIndexOf(':');
    if (dois < 1) throw new IllegalStateException("CCA_ANTIVIRUS precisa ser maquina:porta");
    maquina = endereco.substring(0, dois);
    porta = Integer.parseInt(endereco.substring(dois + 1));
  }

  public Resultado conferir(byte[] conteudo) {
    if (maquina == null) return Resultado.LIMPO;
    try (Socket s = new Socket()) {
      s.connect(new InetSocketAddress(maquina, porta), CONECTAR_MS);
      s.setSoTimeout(RESPONDER_MS);
      DataOutputStream envio = new DataOutputStream(s.getOutputStream());
      envio.write("zINSTREAM\0".getBytes(StandardCharsets.US_ASCII));
      for (int i = 0; i < conteudo.length; i += BLOCO) {
        int n = Math.min(BLOCO, conteudo.length - i);
        envio.writeInt(n);
        envio.write(conteudo, i, n);
      }
      envio.writeInt(0);
      envio.flush();
      String r =
          new String(s.getInputStream().readNBytes(MAX_RESPOSTA), StandardCharsets.US_ASCII)
              .replace("\0", "")
              .strip();
      if (r.equals("stream: OK")) return Resultado.LIMPO;
      if (r.endsWith(" FOUND")) return Resultado.PERIGOSO;
      LOG.error("Resposta inesperada do antivírus");
    } catch (IOException e) {
      LOG.error("Antivírus fora do ar: {}", e.getClass().getSimpleName());
    }
    return Resultado.FORA_DO_AR;
  }
}
