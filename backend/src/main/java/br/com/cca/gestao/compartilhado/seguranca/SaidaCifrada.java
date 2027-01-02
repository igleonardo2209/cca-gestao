package br.com.cca.gestao.compartilhado.seguranca;

import java.io.DataOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/**
 * Cifra em blocos, para um arquivo de qualquer tamanho passar com pouca memória. Cada bloco sabe de
 * que arquivo é, em que posição está e se é o último: trocar, repetir ou cortar um deles impede
 * abrir.
 */
public class SaidaCifrada extends OutputStream {
  static final int BLOCO = 1 << 20;
  static final String MARCA = "CCACIF01";
  static final int LETRAS = 32;

  private final DataOutputStream para;
  private final Cifra cifra;
  private final String uso;
  private final String id = Cifra.sortearLetras(LETRAS);
  private final byte[] bloco = new byte[BLOCO];
  private int cheio;
  private long posicao;

  /**
   * @param uso para que serve o conteúdo; só abre quem disser o mesmo
   */
  public SaidaCifrada(OutputStream para, Cifra cifra, String uso) throws IOException {
    this.para = new DataOutputStream(para);
    this.cifra = cifra;
    this.uso = uso;
    this.para.write((MARCA + id).getBytes(StandardCharsets.US_ASCII));
  }

  static String dono(String uso, String id, long posicao, boolean ultimo) {
    return uso + ":" + id + ":" + posicao + ":" + ultimo;
  }

  @Override
  public void write(int b) throws IOException {
    write(new byte[] {(byte) b}, 0, 1);
  }

  @Override
  public void write(byte[] b, int inicio, int tamanho) throws IOException {
    int i = inicio;
    int falta = tamanho;
    while (falta > 0) {
      if (cheio == BLOCO) gravar(false);
      int n = Math.min(falta, BLOCO - cheio);
      System.arraycopy(b, i, bloco, cheio, n);
      cheio += n;
      i += n;
      falta -= n;
    }
  }

  /** Sem isto o arquivo fica sem o último bloco, e não abre. */
  public void terminar() throws IOException {
    gravar(true);
    para.flush();
  }

  private void gravar(boolean ultimo) throws IOException {
    byte[] claro = Arrays.copyOf(bloco, cheio);
    byte[] c = cifra.cifrar(claro, dono(uso, id, posicao++, ultimo));
    para.writeBoolean(ultimo);
    para.writeInt(c.length);
    para.write(c);
    cheio = 0;
  }
}
