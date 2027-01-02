package br.com.cca.gestao.arquivos.aplicacao;

import br.com.cca.gestao.arquivos.dominio.TipoDeArquivo;
import br.com.cca.gestao.arquivos.infra.Armazem;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.Locale;
import java.util.function.Function;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** PDFs grandes, como o de um livro: passam em pedaços, sem ocupar a memória. */
@Service
public class Pdfs {
  public static final int MAX_BYTES = 100 * 1024 * 1024;
  private static final String EXTENSAO = ".pdf";

  /** Pronto para guardar. */
  public static final class Conferido {
    private final Armazem.Espera espera;
    private final String nome;

    private Conferido(Armazem.Espera espera, String nome) {
      this.espera = espera;
      this.nome = nome;
    }

    public String nome() {
      return nome;
    }

    public int tamanho() {
      return (int) espera.tamanho();
    }
  }

  private final Armazem armazem;
  private final Triagem triagem;

  Pdfs(Armazem armazem, Triagem triagem) {
    this.armazem = armazem;
    this.triagem = triagem;
  }

  /**
   * Recebe e confere. O envio e o antivírus demoram: roda fora de transação.
   *
   * @param guardar grava o registro e chama {@link #efetivar}; se falhar, o arquivo não fica
   */
  public <T> T receber(
      String nomeEnviado, InputStream conteudo, UsuarioAtual quem, Function<Conferido, T> guardar) {
    Armazem.Espera e = armazem.receber(conteudo, MAX_BYTES);
    try {
      String nome = Triagem.nome(nomeEnviado);
      if (!nome.toLowerCase(Locale.ROOT).endsWith(EXTENSAO)
          || !TipoDeArquivo.confere(EXTENSAO, e.inicio())) throw new Falha(400, "pdf_tipo");
      if (e.tamanho() > MAX_BYTES) throw new Falha(400, "pdf_grande");
      try (InputStream i = armazem.abrir(e)) {
        triagem.exigirLimpo(i, quem);
      } catch (IOException x) {
        throw new UncheckedIOException(x);
      }
      return guardar.apply(new Conferido(e, nome));
    } finally {
      // Depois de guardado já mudou de nome, e aqui não há o que apagar.
      armazem.descartar(e);
    }
  }

  /** Devolve a chave, que o registro guarda. */
  @Transactional(propagation = Propagation.MANDATORY)
  public String efetivar(Conferido c) {
    return armazem.efetivar(c.espera);
  }

  /** Quem recebe fecha. */
  public InputStream abrir(String chave) {
    return armazem.abrir(chave).orElseThrow(Falha::naoEncontrado);
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void apagar(String chave) {
    armazem.apagar(chave);
  }
}
