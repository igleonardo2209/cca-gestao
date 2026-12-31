package br.com.cca.gestao.catalogo.aplicacao;

import br.com.cca.gestao.catalogo.dominio.Avaliacao;
import br.com.cca.gestao.catalogo.dominio.EsquemaAvaliacao;
import br.com.cca.gestao.catalogo.dominio.EsquemaAvaliacao.Situacao;
import br.com.cca.gestao.catalogo.dominio.Idioma;
import br.com.cca.gestao.catalogo.dominio.Livro;
import br.com.cca.gestao.catalogo.infra.EsquemaRepository;
import br.com.cca.gestao.catalogo.infra.IdiomaRepository;
import br.com.cca.gestao.catalogo.infra.LivroRepository;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.auditoria.CampoAuditado;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.math.BigDecimal;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Os livros da escola, a sequência entre eles e a forma de avaliação de cada um. */
@Service
@Transactional
public class Livros {
  private static final int MAX_PAGINAS = 2000;

  public record IdiomaEnsino(String nome, List<String> niveis, boolean ativo) {}

  /** Zero em {@code pontos} quando cada prova tem os seus. */
  public record CriterioVisto(
      String nome,
      BigDecimal pontos,
      BigDecimal minimo,
      @JsonInclude(JsonInclude.Include.NON_NULL) Boolean livre,
      @JsonInclude(JsonInclude.Include.NON_NULL) Boolean tarefas) {}

  public record AvaliacaoVista(
      int versao,
      Integer unidades,
      Integer unidadesPorProva,
      BigDecimal mediaMinima,
      List<CriterioVisto> criterios,
      List<List<Avaliacao.Valor>> porProva) {}

  public record Completo(
      long id,
      String nome,
      String colecao,
      String idioma,
      String nivel,
      Livro.Publico publico,
      String editora,
      String descricao,
      Integer paginas,
      Long proximoId,
      boolean disponivel,
      AvaliacaoVista ativo,
      AvaliacaoVista rascunho,
      PdfsDosLivros.Pdf pdf,
      Map<String, PdfsDosLivros.Pdf> provasPdf,
      Map<String, PdfsDosLivros.Pdf> gabaritosPdf) {}

  /** O que a tela envia. */
  public record Enviado(
      String nome,
      String colecao,
      String idioma,
      String nivel,
      Livro.Publico publico,
      String editora,
      String descricao,
      Integer paginas,
      Long proximoId,
      boolean disponivel,
      Avaliacao avaliacao,
      boolean ativar) {}

  private final IdiomaRepository idiomas;
  private final LivroRepository livros;
  private final EsquemaRepository esquemas;
  private final Auditoria auditoria;
  private final List<UsoDosLivros> usos;
  private final Fila fila;
  private final PdfsDosLivros pdfs;

  Livros(
      IdiomaRepository idiomas,
      LivroRepository livros,
      EsquemaRepository esquemas,
      Auditoria auditoria,
      List<UsoDosLivros> usos,
      Fila fila,
      PdfsDosLivros pdfs) {
    this.idiomas = idiomas;
    this.livros = livros;
    this.esquemas = esquemas;
    this.auditoria = auditoria;
    this.usos = usos;
    this.fila = fila;
    this.pdfs = pdfs;
  }

  @Transactional(readOnly = true)
  public List<IdiomaEnsino> idiomas() {
    return idiomas.findByAtivoTrueOrderByOrdem().stream()
        .map(i -> new IdiomaEnsino(i.nome(), i.niveis(), i.ativo()))
        .toList();
  }

  /** Inclui os que a escola deixou de ensinar: há quem já os dê. */
  @Transactional(readOnly = true)
  public List<String> nomesDosIdiomas() {
    return idiomas.findAll().stream().map(Idioma::nome).toList();
  }

  @Transactional(readOnly = true)
  public List<Completo> listar() {
    Map<Long, EsquemaAvaliacao> ativos = new HashMap<>();
    Map<Long, EsquemaAvaliacao> rascunhos = new HashMap<>();
    for (EsquemaAvaliacao e : esquemas.findBySituacaoNot(Situacao.SUBSTITUIDO))
      (e.situacao() == Situacao.ATIVO ? ativos : rascunhos).put(e.livroId(), e);
    Map<Long, PdfsDosLivros.DoLivro> pdf = pdfs.todos();
    return livros.findAllByOrderById().stream()
        .map(l ->
            montar(
                l,
                ativos.get(l.id()),
                rascunhos.get(l.id()),
                pdf.getOrDefault(l.id(), PdfsDosLivros.DoLivro.NENHUM)))
        .toList();
  }

  /** Versões da avaliação, inclusive as que o livro já trocou: há turma que começou com elas. */
  @Transactional(readOnly = true)
  public Map<Long, AvaliacaoVista> avaliacoes(Collection<Long> esquemaIds) {
    return esquemas.findAllById(esquemaIds).stream()
        .collect(Collectors.toMap(EsquemaAvaliacao::id, Livros::vista));
  }

  @Transactional(readOnly = true)
  public Completo ver(long id) {
    return montar(achar(id));
  }

  public Completo criar(Enviado e) {
    fila.entrar();
    Livro l = livros.saveAndFlush(new Livro(conferir(e, null)));
    gravarAvaliacao(l, e.avaliacao(), e.ativar(), true);
    return montar(l);
  }

  public Completo alterar(long id, Enviado e) {
    fila.entrar();
    Livro l = achar(id);
    l.mudar(conferir(e, l));
    livros.flush();
    gravarAvaliacao(l, e.avaliacao(), e.ativar(), false);
    return montar(l);
  }

  public Completo descartarRascunho(long id) {
    fila.entrar();
    Livro l = achar(id);
    if (tirarRascunho(id)) registrar(l, "rascunho");
    return montar(l);
  }

  private Livro achar(long id) {
    return livros.findById(id).orElseThrow(Falha::naoEncontrado);
  }

  private Livro.Dados conferir(Enviado e, Livro atual) {
    Idioma idioma = idiomas.findByNome(e.idioma()).orElseThrow(Falha::invalido);
    Falha.exigir(e.nivel() == null || idioma.niveis().contains(e.nivel()));
    Falha.exigir(e.paginas() == null || (e.paginas() >= 1 && e.paginas() <= MAX_PAGINAS));
    e.avaliacao().conferir();
    List<Livro> todos = livros.findAllByOrderById();
    Livro proximo = null;
    if (e.proximoId() != null) {
      proximo =
          todos.stream()
              .filter(l -> l.id().equals(e.proximoId()))
              .findFirst()
              .orElseThrow(Falha::invalido);
      Falha.exigir(proximo.dados().idioma().equals(idioma));
    }
    String nome = e.nome().trim();
    for (Livro l : todos) {
      if (l == atual || !l.dados().idioma().equals(idioma)) continue;
      if (l.dados().nome().equalsIgnoreCase(nome)) throw new Falha(409, "nome_repetido");
    }
    if (atual != null) {
      conferirSequencia(atual, idioma, proximo, todos);
      if (!atual.dados().idioma().equals(idioma)
          && usos.stream().anyMatch(u -> u.emUso(atual.id()))) throw new Falha(409, "livro_em_uso");
    }
    if (e.ativar()) e.avaliacao().conferirParaAtivar();
    return new Livro.Dados(
        nome,
        e.colecao().trim(),
        idioma,
        e.nivel(),
        e.publico(),
        e.editora().trim(),
        e.descricao().trim(),
        e.paginas(),
        proximo,
        e.disponivel());
  }

  private static void conferirSequencia(
      Livro atual, Idioma idioma, Livro proximo, List<Livro> todos) {
    int passos = 0;
    for (Livro p = proximo; p != null && passos++ <= todos.size(); p = p.dados().proximo())
      if (p.id().equals(atual.id())) throw new Falha(409, "sequencia_circular");
    // Outros livros apontam para este: mudar o idioma quebraria a sequência deles.
    if (!atual.dados().idioma().equals(idioma))
      for (Livro l : todos) Falha.exigir(!atual.id().equals(l.proximoId()));
  }

  private void gravarAvaliacao(Livro l, Avaliacao nova, boolean ativar, boolean criando) {
    EsquemaAvaliacao ativo = esquemas.findByLivroIdAndSituacao(l.id(), Situacao.ATIVO).orElse(null);
    Avaliacao rascunho =
        esquemas
            .findByLivroIdAndSituacao(l.id(), Situacao.RASCUNHO)
            .map(EsquemaAvaliacao::avaliacao)
            .orElse(null);
    boolean mudou = ativo == null || !ativo.avaliacao().equals(nova);
    if (!ativar && mudou && nova.equals(rascunho)) return;
    boolean tirou = tirarRascunho(l.id());
    if (mudou) {
      int versao = ativo == null ? 1 : ativo.versao() + 1;
      if (ativar && ativo != null) {
        ativo.substituir();
        esquemas.flush();
      }
      long id =
          esquemas
              .saveAndFlush(
                  new EsquemaAvaliacao(
                      l.id(), versao, ativar ? Situacao.ATIVO : Situacao.RASCUNHO, nova))
              .id();
      if (ativar) usos.forEach(u -> u.avaliacaoAtivada(l.id(), id));
    }
    if (!criando && (mudou || tirou)) registrar(l, ativar && mudou ? "avaliacao" : "rascunho");
  }

  private boolean tirarRascunho(long livroId) {
    var r = esquemas.findByLivroIdAndSituacao(livroId, Situacao.RASCUNHO);
    r.ifPresent(esquemas::delete);
    esquemas.flush();
    return r.isPresent();
  }

  private void registrar(Livro l, String campo) {
    auditoria.registrar(
        Auditoria.Acao.ALTEROU, l.registro(), List.of(new CampoAuditado(campo, null, null, true)));
  }

  private Completo montar(Livro l) {
    return montar(
        l,
        esquemas.findByLivroIdAndSituacao(l.id(), Situacao.ATIVO).orElse(null),
        esquemas.findByLivroIdAndSituacao(l.id(), Situacao.RASCUNHO).orElse(null),
        pdfs.doLivro(l.id()));
  }

  private static Completo montar(
      Livro l, EsquemaAvaliacao ativo, EsquemaAvaliacao rascunho, PdfsDosLivros.DoLivro pdf) {
    Livro.Dados d = l.dados();
    return new Completo(
        l.id(),
        d.nome(),
        d.colecao(),
        d.idioma().nome(),
        d.nivel(),
        d.publico(),
        d.editora(),
        d.descricao(),
        d.paginas(),
        l.proximoId(),
        d.disponivel(),
        vista(ativo),
        vista(rascunho),
        pdf.pdf(),
        pdf.provas(),
        pdf.gabaritos());
  }

  private static AvaliacaoVista vista(EsquemaAvaliacao e) {
    if (e == null) return null;
    Avaliacao a = e.avaliacao();
    return new AvaliacaoVista(
        e.versao(),
        a.unidades(),
        a.unidadesPorProva(),
        a.mediaMinima(),
        a.criterios().stream()
            .map(c ->
                new CriterioVisto(
                    c.nome(),
                    c.pontos() == null ? BigDecimal.ZERO : c.pontos(),
                    c.minimo(),
                    c.livre() ? true : null,
                    c.tarefas() ? true : null))
            .toList(),
        a.porProva());
  }
}
