package br.com.cca.gestao.backups.infra;

import br.com.cca.gestao.compartilhado.seguranca.Cifra;
import java.io.DataInputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/** Lê o que {@link SaidaCifrada} gravou, e falha se faltar ou mudar qualquer pedaço. */
class EntradaCifrada extends InputStream {
  private final DataInputStream de;
  private final Cifra cifra;
  private final String id;
  private byte[] bloco = new byte[0];
  private int lido;
  private long posicao;
  private boolean fim;

  EntradaCifrada(InputStream de, Cifra cifra) throws IOException {
    this.de = new DataInputStream(de);
    this.cifra = cifra;
    int marca = SaidaCifrada.MARCA.length();
    String inicio =
        new String(this.de.readNBytes(marca + SaidaCifrada.LETRAS), StandardCharsets.US_ASCII);
    if (inicio.length() != marca + SaidaCifrada.LETRAS || !inicio.startsWith(SaidaCifrada.MARCA))
      throw new IOException("não é um backup deste sistema");
    id = inicio.substring(marca);
  }

  @Override
  public int read() throws IOException {
    byte[] b = new byte[1];
    return read(b, 0, 1) < 0 ? -1 : b[0] & 0xff;
  }

  @Override
  public int read(byte[] b, int inicio, int tamanho) throws IOException {
    if (tamanho == 0) return 0;
    while (lido == bloco.length) {
      if (fim) return -1;
      proximo();
    }
    int n = Math.min(tamanho, bloco.length - lido);
    System.arraycopy(bloco, lido, b, inicio, n);
    lido += n;
    return n;
  }

  private void proximo() throws IOException {
    try {
      fim = de.readBoolean();
      int tamanho = de.readInt();
      if (tamanho < 1 || tamanho > SaidaCifrada.BLOCO + 64)
        throw new IOException("backup alterado");
      byte[] c = de.readNBytes(tamanho);
      if (c.length != tamanho) throw new EOFException();
      bloco = cifra.decifrar(c, SaidaCifrada.dono(id, posicao++, fim));
      lido = 0;
      if (fim && de.read() >= 0) throw new IOException("backup alterado");
    } catch (EOFException e) {
      throw new IOException("backup incompleto", e);
    } catch (IllegalStateException e) {
      throw new IOException("backup alterado, ou de outra chave", e);
    }
  }

  @Override
  public void close() throws IOException {
    de.close();
  }
}
