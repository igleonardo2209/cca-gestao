package br.com.cca.gestao.arquivos.infra;

import br.com.cca.gestao.compartilhado.seguranca.Cifra;
import br.com.cca.gestao.compartilhado.seguranca.EntradaCifrada;
import br.com.cca.gestao.compartilhado.seguranca.SaidaCifrada;
import java.io.BufferedOutputStream;
import java.io.ByteArrayInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.stream.Stream;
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
  private static final int INICIO = 1024;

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

  /**
   * Recebido e cifrado, ainda sem registro no banco.
   *
   * @param inicio o começo do conteúdo, que diz o formato
   */
  public record Espera(String chave, long tamanho, byte[] inicio) {}

  static final String PARCIAL = ".parcial";

  public static String uso(String chave) {
    return "arquivo:" + chave;
  }

  /** Pouco a pouco: um livro inteiro não cabe na memória. Para logo depois de passar do máximo. */
  public Espera receber(InputStream de, long maximo) {
    String chave = Cifra.sortearLetras(LETRAS);
    Path destino = parcial(chave);
    try {
      Files.createDirectories(destino.getParent());
      byte[] inicio = de.readNBytes(INICIO);
      long tamanho = inicio.length;
      try (OutputStream f = new BufferedOutputStream(Files.newOutputStream(destino))) {
        SaidaCifrada s = new SaidaCifrada(f, cifra, uso(chave));
        s.write(inicio);
        byte[] b = new byte[64 * 1024];
        for (int n = 0; n >= 0 && tamanho <= maximo; n = de.read(b)) {
          s.write(b, 0, n);
          tamanho += n;
        }
        s.terminar();
      } catch (IOException e) {
        Files.deleteIfExists(destino);
        throw e;
      }
      return new Espera(chave, tamanho, inicio);
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  public InputStream abrir(Espera e) {
    try {
      return EntradaCifrada.abrir(parcial(e.chave), cifra, uso(e.chave));
    } catch (IOException x) {
      throw new UncheckedIOException(x);
    }
  }

  public void descartar(Espera e) {
    try {
      Files.deleteIfExists(parcial(e.chave));
    } catch (IOException x) {
      LOG.error("Arquivo que ficou no disco: {}", e.chave);
    }
  }

  /** Se a gravação no banco falhar, o arquivo também não fica. */
  public String efetivar(Espera e) {
    try {
      // Aparece inteiro ou não aparece.
      Files.move(parcial(e.chave), caminho(e.chave), StandardCopyOption.ATOMIC_MOVE);
    } catch (IOException x) {
      throw new UncheckedIOException(x);
    }
    aoTerminar(TransactionSynchronization.STATUS_ROLLED_BACK, e.chave);
    return e.chave;
  }

  public String guardar(byte[] conteudo) {
    return efetivar(receber(new ByteArrayInputStream(conteudo), conteudo.length));
  }

  /** O que o servidor começou a receber e não terminou, por ter caído. */
  public void limparEsperas() {
    Instant limite = Instant.now().minus(1, ChronoUnit.DAYS);
    try (Stream<Path> l = Files.walk(pasta)) {
      for (Path p : l.filter(x -> x.toString().endsWith(PARCIAL)).toList())
        if (Files.getLastModifiedTime(p).toInstant().isBefore(limite)) Files.deleteIfExists(p);
    } catch (IOException | UncheckedIOException e) {
      LOG.error("Não foi possível limpar os envios interrompidos", e);
    }
  }

  /** Quem recebe fecha. */
  public Optional<InputStream> abrir(String chave) {
    try {
      return Optional.of(EntradaCifrada.abrir(caminho(chave), cifra, uso(chave)));
    } catch (NoSuchFileException e) {
      LOG.error("Arquivo ausente no disco: {}", chave);
      return Optional.empty();
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  public Optional<byte[]> ler(String chave) {
    return abrir(chave)
        .map(i -> {
          try (i) {
            return i.readAllBytes();
          } catch (IOException e) {
            throw new UncheckedIOException(e);
          }
        });
  }

  /** Copia para fora, e só dá o nome definitivo à cópia que abre inteira. */
  public boolean copiar(String chave, Path destino) throws IOException {
    Files.createDirectories(destino.getParent());
    Path parcial = destino.resolveSibling(chave + PARCIAL);
    try (InputStream de = Files.newInputStream(caminho(chave));
        FileOutputStream para = new FileOutputStream(parcial.toFile())) {
      de.transferTo(para);
      para.getFD().sync();
    } catch (NoSuchFileException e) {
      return false;
    }
    if (EntradaCifrada.confere(parcial, cifra, uso(chave))) {
      Files.move(parcial, destino, StandardCopyOption.ATOMIC_MOVE);
      return true;
    }
    Files.deleteIfExists(parcial);
    if (EntradaCifrada.confere(caminho(chave), cifra, uso(chave)))
      throw new IOException("a cópia do arquivo saiu diferente");
    return false;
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

  private Path parcial(String chave) {
    return caminho(chave).resolveSibling(chave + PARCIAL);
  }

  private Path caminho(String chave) {
    if (!chave.matches("[a-z2-9]{" + LETRAS + "}")) throw new IllegalArgumentException("chave");
    return pasta.resolve(chave.substring(0, 2)).resolve(chave);
  }
}
