package br.com.cca.gestao.backups.infra;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.seguranca.Cifra;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Arrays;
import java.util.Random;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** O formato da cópia: abre igual em qualquer tamanho e não abre se mudar qualquer pedaço. */
class CifradaTest extends ComServidor {
  private static final int BLOCO = SaidaCifrada.BLOCO;

  @Autowired private Cifra cifra;

  private byte[] cifrar(byte[] claro) throws IOException {
    ByteArrayOutputStream b = new ByteArrayOutputStream();
    SaidaCifrada s = new SaidaCifrada(b, cifra);
    s.write(claro);
    s.terminar();
    return b.toByteArray();
  }

  private byte[] abrir(byte[] guardado) throws IOException {
    try (EntradaCifrada e = new EntradaCifrada(new ByteArrayInputStream(guardado), cifra)) {
      return e.readAllBytes();
    }
  }

  private static byte[] sorteados(int tamanho) {
    byte[] b = new byte[tamanho];
    new Random(tamanho).nextBytes(b);
    return b;
  }

  @Test
  void abreIgualEmQualquerTamanho() throws IOException {
    for (int t : new int[] {0, 1, BLOCO - 1, BLOCO, BLOCO + 1, 3 * BLOCO, 3 * BLOCO + 7})
      assertThat(Arrays.equals(abrir(cifrar(sorteados(t))), sorteados(t))).as("" + t).isTrue();
  }

  @Test
  void naoAbreCortadaAlteradaNemComPedacoTrocado() throws IOException {
    byte[] g = cifrar(sorteados(2 * BLOCO + 5));
    int inicio = SaidaCifrada.MARCA.length() + SaidaCifrada.LETRAS;
    int bloco = (g.length - inicio - (5 + 29 + 5)) / 2;

    // Cortada no meio, e cortada exatamente no fim de um bloco.
    recusa(Arrays.copyOf(g, g.length / 2));
    recusa(Arrays.copyOf(g, inicio + bloco));
    // Um byte mudado em qualquer lugar.
    for (int i : new int[] {0, 9, inicio, inicio + 3, inicio + 100, g.length - 1}) {
      byte[] x = g.clone();
      x[i] ^= 1;
      recusa(x);
    }
    // Dois blocos trocados de lugar.
    byte[] t = g.clone();
    System.arraycopy(g, inicio, t, inicio + bloco, bloco);
    System.arraycopy(g, inicio + bloco, t, inicio, bloco);
    recusa(t);
    // Algo a mais no fim.
    recusa(Arrays.copyOf(g, g.length + 1));
  }

  private void recusa(byte[] guardado) {
    assertThatThrownBy(() -> abrir(guardado)).isInstanceOf(IOException.class);
  }
}
