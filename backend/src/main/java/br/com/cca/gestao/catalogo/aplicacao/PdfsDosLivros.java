package br.com.cca.gestao.catalogo.aplicacao;

import br.com.cca.gestao.arquivos.aplicacao.Pdfs;
import br.com.cca.gestao.catalogo.dominio.Livro;
import br.com.cca.gestao.catalogo.infra.LivroRepository;
import br.com.cca.gestao.catalogo.infra.PdfsNoBanco;
import br.com.cca.gestao.catalogo.infra.PdfsNoBanco.Guardado;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.auditoria.CampoAuditado;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import java.io.InputStream;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionOperations;

/** O PDF de cada livro, o de cada prova dele e o do gabarito dela, para ver e imprimir. */
@Service
public class PdfsDosLivros {
  private static final int MAX_PRIMEIRA = 200;

  /**
   * @param primeira em que folha do PDF está a página 1 do livro
   */
  public record Pdf(String nome, int tamanho, int primeira) {}

  /**
   * @param pdf o do próprio livro, ou {@code null}
   * @param provas pelas unidades de cada uma, inclusive as que saíram do boletim
   * @param gabaritos as respostas, pelas mesmas unidades
   */
  public record DoLivro(Pdf pdf, Map<String, Pdf> provas, Map<String, Pdf> gabaritos) {
    public static final DoLivro NENHUM = new DoLivro(null, Map.of(), Map.of());
  }

  /**
   * Onde o PDF fica no livro.
   *
   * @param prova as unidades dela, como "1-2"; {@code null} no PDF do próprio livro
   * @param gabarito as respostas da prova, e não a prova
   */
  public record Lugar(String prova, boolean gabarito) {
    public static final Lugar LIVRO = new Lugar(null, false);
  }

  public record Aberto(String nome, int tamanho, InputStream conteudo) {}

  private final PdfsNoBanco pdfs;
  private final Pdfs arquivos;
  private final LivroRepository livros;
  private final Catalogo catalogo;
  private final Auditoria auditoria;
  private final Fila fila;
  private final TransactionOperations transacao;

  PdfsDosLivros(
      PdfsNoBanco pdfs,
      Pdfs arquivos,
      LivroRepository livros,
      Catalogo catalogo,
      Auditoria auditoria,
      Fila fila,
      TransactionOperations transacao) {
    this.pdfs = pdfs;
    this.arquivos = arquivos;
    this.livros = livros;
    this.catalogo = catalogo;
    this.auditoria = auditoria;
    this.fila = fila;
    this.transacao = transacao;
  }

  @Transactional(readOnly = true)
  public Map<Long, DoLivro> todos() {
    return pdfs.todos().stream()
        .collect(
            Collectors.groupingBy(
                Guardado::livroId,
                Collectors.collectingAndThen(Collectors.toList(), PdfsDosLivros::juntar)));
  }

  @Transactional(readOnly = true)
  public DoLivro doLivro(long livroId) {
    return juntar(pdfs.doLivro(livroId));
  }

  private static DoLivro juntar(List<Guardado> l) {
    Pdf livro = null;
    Map<String, Pdf> provas = new LinkedHashMap<>();
    Map<String, Pdf> gabaritos = new LinkedHashMap<>();
    for (Guardado g : l)
      if (g.prova() == null) livro = pdf(g);
      else (g.gabarito() ? gabaritos : provas).put(g.prova(), pdf(g));
    return new DoLivro(livro, provas, gabaritos);
  }

  /** Se as respostas daquela prova já foram enviadas. */
  @Transactional(readOnly = true)
  public boolean temGabarito(long livroId, String prova) {
    return pdfs.achar(livroId, prova, true).isPresent();
  }

  /** Uma chamada só abre o arquivo; a leitura vem depois, sem ocupar o banco. */
  @Transactional
  public Aberto abrir(long livroId, Lugar lugar) {
    Livro l = livros.findById(livroId).orElseThrow(Falha::naoEncontrado);
    Guardado g = achar(livroId, lugar);
    auditoria.registrar(
        Auditoria.Acao.CONSULTOU, l.registro(), List.of(campo(lugar, null, texto(g))));
    return new Aberto(g.nome(), g.tamanho(), arquivos.abrir(g.chave()));
  }

  /** Confere o destino antes de receber cem megabytes, e de novo na hora de guardar. */
  public Pdf guardar(
      long livroId, Lugar lugar, String nome, InputStream conteudo, UsuarioAtual quem) {
    transacao.executeWithoutResult(t -> destino(livroId, lugar.prova()));
    return arquivos.receber(
        nome,
        conteudo,
        quem,
        c ->
            transacao.execute(t -> {
              fila.entrar();
              Livro l = destino(livroId, lugar.prova());
              Optional<Guardado> antes = pdfs.achar(livroId, lugar.prova(), lugar.gabarito());
              antes.ifPresent(this::apagar);
              Guardado g =
                  new Guardado(
                      livroId,
                      lugar.prova(),
                      lugar.gabarito(),
                      c.nome(),
                      c.tamanho(),
                      1,
                      arquivos.efetivar(c));
              pdfs.criar(g);
              registrar(l, lugar, antes.orElse(null), g);
              return pdf(g);
            }));
  }

  /** Só entra prova, ou gabarito, de lacuna que o boletim do livro tem hoje. */
  private Livro destino(long livroId, String prova) {
    Livro l = livros.findById(livroId).orElseThrow(Falha::naoEncontrado);
    if (prova != null && !catalogo.provasEmUso().getOrDefault(livroId, List.of()).contains(prova))
      throw Falha.naoEncontrado();
    return l;
  }

  @Transactional
  public Pdf numerar(long livroId, int primeira) {
    fila.entrar();
    Livro l = livros.findById(livroId).orElseThrow(Falha::naoEncontrado);
    Guardado g = achar(livroId, Lugar.LIVRO);
    Falha.exigir(primeira >= 1 && primeira <= MAX_PRIMEIRA);
    if (primeira != g.primeira()) {
      pdfs.numerar(livroId, primeira);
      auditoria.registrar(
          Auditoria.Acao.ALTEROU,
          l.registro(),
          List.of(new CampoAuditado("primeira", "" + g.primeira(), "" + primeira, null)));
    }
    return new Pdf(g.nome(), g.tamanho(), primeira);
  }

  /** Vale também para a prova que ficou fora do boletim depois de enviada. */
  @Transactional
  public void remover(long livroId, Lugar lugar) {
    fila.entrar();
    Livro l = livros.findById(livroId).orElseThrow(Falha::naoEncontrado);
    Guardado g = achar(livroId, lugar);
    apagar(g);
    registrar(l, lugar, g, null);
  }

  private void apagar(Guardado g) {
    pdfs.apagar(g.livroId(), g.prova(), g.gabarito());
    arquivos.apagar(g.chave());
  }

  private Guardado achar(long livroId, Lugar lugar) {
    return pdfs.achar(livroId, lugar.prova(), lugar.gabarito()).orElseThrow(Falha::naoEncontrado);
  }

  private void registrar(Livro l, Lugar lugar, Guardado de, Guardado para) {
    auditoria.registrar(
        Auditoria.Acao.ALTEROU, l.registro(), List.of(campo(lugar, texto(de), texto(para))));
  }

  private static CampoAuditado campo(Lugar lugar, String de, String para) {
    String nome = lugar.gabarito() ? "gabaritosPdf" : "provasPdf";
    return new CampoAuditado(lugar.prova() == null ? "pdf" : nome, de, para, null);
  }

  private static String texto(Guardado g) {
    if (g == null) return null;
    return g.prova() == null ? g.nome() : g.prova() + ": " + g.nome();
  }

  private static Pdf pdf(Guardado g) {
    return new Pdf(g.nome(), g.tamanho(), g.primeira());
  }
}
