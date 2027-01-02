package br.com.cca.gestao.compartilhado.seguranca;

import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;

/** Lê o que {@link SaidaCifrada} gravou, e falha se faltar ou mudar qualquer pedaço. */
public class EntradaCifrada extends InputStream {
  /** Não é deste sistema, ou faltou ou mudou algum pedaço. */
  public static class Alterado extends IOException {
    private static final long serialVersionUID = 1;

    Alterado(String mensagem, Throwable causa) {
      super(mensagem, causa);
    }
  }

  private final DataInputStream de;
  private final Cifra cifra;
  private final String uso;
  private final String id;
  private byte[] bloco = new byte[0];
  private int lido;
  private long posicao;
  private boolean fim;

  public EntradaCifrada(InputStream de, Cifra cifra, String uso) throws IOException {
    this.de = new DataInputStream(de);
    this.cifra = cifra;
    this.uso = uso;
    int marca = SaidaCifrada.MARCA.length();
    String inicio =
        new String(this.de.readNBytes(marca + SaidaCifrada.LETRAS), StandardCharsets.US_ASCII);
    if (inicio.length() != marca + SaidaCifrada.LETRAS || !inicio.startsWith(SaidaCifrada.MARCA))
      throw new Alterado("não é um arquivo deste sistema", null);
    id = inicio.substring(marca);
  }

  public static EntradaCifrada abrir(Path arquivo, Cifra cifra, String uso) throws IOException {
    InputStream i = new BufferedInputStream(Files.newInputStream(arquivo));
    try {
      return new EntradaCifrada(i, cifra, uso);
    } catch (IOException e) {
      i.close();
      throw e;
    }
  }

  /** Lê até o fim: {@code false} se o arquivo não existe ou não abre inteiro. */
  public static boolean confere(Path arquivo, Cifra cifra, String uso) throws IOException {
    try (EntradaCifrada e = abrir(arquivo, cifra, uso)) {
      e.transferTo(OutputStream.nullOutputStream());
      return true;
    } catch (NoSuchFileException | Alterado e) {
      return false;
    }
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
        throw new Alterado("arquivo alterado", null);
      byte[] c = de.readNBytes(tamanho);
      if (c.length != tamanho) throw new EOFException();
      bloco = cifra.decifrar(c, SaidaCifrada.dono(uso, id, posicao++, fim));
      lido = 0;
      if (fim && de.read() >= 0) throw new Alterado("arquivo alterado", null);
    } catch (EOFException e) {
      throw new Alterado("arquivo incompleto", e);
    } catch (IllegalStateException e) {
      throw new Alterado("arquivo alterado, ou de outra chave", e);
    }
  }

  @Override
  public void close() throws IOException {
    de.close();
  }
}
