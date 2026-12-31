package br.com.cca.gestao.backups.infra;

import br.com.cca.gestao.compartilhado.seguranca.Cifra;
import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.DigestInputStream;
import java.security.DigestOutputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * A pasta das cópias: uma por backup do banco, e cada anexo ou foto uma vez só, porque o conteúdo
 * deles nunca muda.
 */
@Component
public class Cofre {
  /** Quem escreve o conteúdo da cópia. */
  @FunctionalInterface
  public interface Conteudo {
    void escrever(OutputStream para) throws IOException;
  }

  /**
   * @param hash SHA-256 do arquivo como está no disco
   */
  public record Copia(long tamanho, String hash) {}

  private final Path pasta;
  private final Cifra cifra;

  Cofre(
      @Value("${cca.backups}") String pasta,
      @Value("${cca.arquivos}") String arquivos,
      Cifra cifra) {
    this.pasta = Path.of(pasta).toAbsolutePath().normalize();
    this.cifra = cifra;
    if (this.pasta.startsWith(Path.of(arquivos).toAbsolutePath().normalize()))
      throw new IllegalStateException("CCA_BACKUPS não pode ficar dentro de CCA_ARQUIVOS");
    try {
      Files.createDirectories(this.pasta.resolve("banco"));
      Files.createDirectories(this.pasta.resolve("arquivos"));
    } catch (IOException e) {
      throw new IllegalStateException("CCA_BACKUPS: não foi possível usar a pasta", e);
    }
  }

  /** Só recebe o nome definitivo depois de relida do disco, decifrada e comparada. */
  public Copia guardar(String nome, Conteudo conteudo) throws IOException {
    Path destino = doBanco(nome);
    Path parcial = destino.resolveSibling(nome + ".parcial");
    try {
      byte[] escrito;
      try (FileOutputStream f = new FileOutputStream(parcial.toFile())) {
        SaidaCifrada cifrada = new SaidaCifrada(new BufferedOutputStream(f), cifra);
        DigestOutputStream claro = new DigestOutputStream(cifrada, sha256());
        conteudo.escrever(claro);
        cifrada.terminar();
        f.getFD().sync();
        escrito = claro.getMessageDigest().digest();
      }
      Copia c = conferir(parcial, escrito);
      Files.move(parcial, destino, StandardCopyOption.ATOMIC_MOVE);
      return c;
    } finally {
      Files.deleteIfExists(parcial);
    }
  }

  private Copia conferir(Path arquivo, byte[] escrito) throws IOException {
    DigestInputStream cifrado =
        new DigestInputStream(new BufferedInputStream(Files.newInputStream(arquivo)), sha256());
    try (DigestInputStream claro =
        new DigestInputStream(new EntradaCifrada(cifrado, cifra), sha256())) {
      claro.transferTo(OutputStream.nullOutputStream());
      if (!Arrays.equals(claro.getMessageDigest().digest(), escrito))
        throw new IOException("a cópia lida do disco é diferente da gravada");
      return new Copia(
          Files.size(arquivo), HexFormat.of().formatHex(cifrado.getMessageDigest().digest()));
    }
  }

  public InputStream abrir(String nome) throws IOException {
    return new EntradaCifrada(new BufferedInputStream(Files.newInputStream(doBanco(nome))), cifra);
  }

  /** Pelo nome, que começa com a data: serve também quando o banco se perdeu. */
  public String maisNovo() throws IOException {
    try (Stream<Path> l = Files.list(pasta.resolve("banco"))) {
      return l.map(p -> p.getFileName().toString())
          .filter(n -> n.endsWith(".bkp"))
          .max(Comparator.naturalOrder())
          .orElseThrow(() -> new IOException("não há cópia na pasta"));
    }
  }

  public boolean abre(String chave) throws IOException {
    try {
      cifra.decifrar(Files.readAllBytes(doArquivo(chave)), chave);
      return true;
    } catch (NoSuchFileException | IllegalStateException e) {
      return false;
    }
  }

  public void exigirVazia(Path destino) throws IOException {
    Files.createDirectories(destino);
    try (Stream<Path> l = Files.list(destino)) {
      if (l.findAny().isPresent()) throw new IOException("a pasta de destino precisa estar vazia");
    }
  }

  public void devolver(String chave, Path destino) throws IOException {
    if (!abre(chave)) throw new IOException("arquivo que não abre na cópia: " + chave);
    Path para = destino.resolve(chave.substring(0, 2)).resolve(chave);
    Files.createDirectories(para.getParent());
    Files.copy(doArquivo(chave), para);
  }

  public Path doArquivo(String chave) {
    if (!chave.matches("[a-z2-9]{32}")) throw new IllegalArgumentException("chave");
    return pasta.resolve("arquivos").resolve(chave.substring(0, 2)).resolve(chave);
  }

  Path doBanco(String nome) {
    if (!nome.matches("cca-[0-9]{8}-[0-9]{6}-[a-z2-9]{4}\\.bkp"))
      throw new IllegalArgumentException("nome de backup");
    return pasta.resolve("banco").resolve(nome);
  }

  private static MessageDigest sha256() {
    try {
      return MessageDigest.getInstance("SHA-256");
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}
