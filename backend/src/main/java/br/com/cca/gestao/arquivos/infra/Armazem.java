package br.com.cca.gestao.arquivos.infra;

import br.com.cca.gestao.compartilhado.seguranca.Cifra;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.util.Arrays;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * O conteúdo dos arquivos, cifrado, em uma pasta que nenhum endereço alcança. O nome em disco é
 * sorteado: não diz de quem é nem o que é. Trocar a pasta por um serviço de nuvem muda só esta
 * classe.
 */
@Component
public class Armazem {
  private static final Logger LOG = LoggerFactory.getLogger(Armazem.class);
  private static final int LETRAS = 32;

  private final Path pasta;
  private final Cifra cifra;

  Armazem(@Value("${cca.arquivos}") String pasta, Cifra cifra) {
    this.pasta = Path.of(pasta).toAbsolutePath().normalize();
    this.cifra = cifra;
    try {
      Files.createDirectories(this.pasta);
    } catch (IOException e) {
      throw new IllegalStateException("CCA_ARQUIVOS: não foi possível usar a pasta", e);
    }
    if (!Files.isWritable(this.pasta))
      throw new IllegalStateException("CCA_ARQUIVOS: sem permissão de gravar na pasta");
  }

  /** Se a gravação no banco falhar, o arquivo também não fica. */
  public String guardar(byte[] conteudo) {
    String chave = Cifra.sortearLetras(LETRAS);
    Path destino = caminho(chave);
    try {
      Files.createDirectories(destino.getParent());
      Path parcial = destino.resolveSibling(chave + ".parcial");
      Files.write(parcial, cifra.cifrar(conteudo, chave));
      // Aparece inteiro ou não aparece.
      Files.move(parcial, destino, StandardCopyOption.ATOMIC_MOVE);
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
    aoTerminar(TransactionSynchronization.STATUS_ROLLED_BACK, chave);
    return chave;
  }

  public Optional<byte[]> ler(String chave) {
    try {
      return Optional.of(cifra.decifrar(Files.readAllBytes(caminho(chave)), chave));
    } catch (NoSuchFileException e) {
      LOG.error("Arquivo ausente no disco: {}", chave);
      return Optional.empty();
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  /** Copia para fora, conferindo antes que o arquivo abre e depois que a cópia saiu igual. */
  public boolean copiar(String chave, Path destino) throws IOException {
    byte[] guardado;
    try {
      guardado = Files.readAllBytes(caminho(chave));
      cifra.decifrar(guardado, chave);
    } catch (NoSuchFileException | IllegalStateException e) {
      return false;
    }
    Files.createDirectories(destino.getParent());
    Path parcial = destino.resolveSibling(chave + ".parcial");
    try (FileChannel f =
        FileChannel.open(
            parcial,
            StandardOpenOption.CREATE,
            StandardOpenOption.WRITE,
            StandardOpenOption.TRUNCATE_EXISTING)) {
      ByteBuffer b = ByteBuffer.wrap(guardado);
      while (b.hasRemaining()) f.write(b);
      f.force(true);
    }
    if (!Arrays.equals(Files.readAllBytes(parcial), guardado))
      throw new IOException("a cópia do arquivo saiu diferente");
    Files.move(parcial, destino, StandardCopyOption.ATOMIC_MOVE);
    return true;
  }

  /** Só depois de o banco confirmar: senão o registro ficaria apontando para nada. */
  public void apagar(String chave) {
    aoTerminar(TransactionSynchronization.STATUS_COMMITTED, chave);
  }

  private void aoTerminar(int situacao, String chave) {
    TransactionSynchronizationManager.registerSynchronization(
        new TransactionSynchronization() {
          @Override
          public void afterCompletion(int s) {
            if (s != situacao) return;
            try {
              Files.deleteIfExists(caminho(chave));
            } catch (IOException e) {
              LOG.error("Arquivo que ficou no disco: {}", chave);
            }
          }
        });
  }

  private Path caminho(String chave) {
    if (!chave.matches("[a-z2-9]{" + LETRAS + "}")) throw new IllegalArgumentException("chave");
    return pasta.resolve(chave.substring(0, 2)).resolve(chave);
  }
}
