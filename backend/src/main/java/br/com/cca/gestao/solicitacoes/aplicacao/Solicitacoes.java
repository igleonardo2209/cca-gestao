package br.com.cca.gestao.solicitacoes.aplicacao;

import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.LivroResumo;
import br.com.cca.gestao.catalogo.aplicacao.PdfsDosLivros;
import br.com.cca.gestao.catalogo.aplicacao.PdfsDosLivros.DoLivro;
import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Paginas;
import br.com.cca.gestao.solicitacoes.dominio.Solicitacao;
import br.com.cca.gestao.solicitacoes.dominio.Solicitacao.Setor;
import br.com.cca.gestao.solicitacoes.dominio.Solicitacao.Situacao;
import br.com.cca.gestao.solicitacoes.dominio.Solicitacao.Tipo;
import br.com.cca.gestao.solicitacoes.infra.Passos;
import br.com.cca.gestao.solicitacoes.infra.Passos.Passo;
import br.com.cca.gestao.solicitacoes.infra.SolicitacaoRepository;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Pedidos entre a equipe, como um help desk. */
@Service
@Transactional
public class Solicitacoes {
  private static final String VER = "solicitacoes:ver";
  private static final String MENSAGEM = "MENSAGEM";
  private static final String FINALIZADA = "FINALIZADA";

  /**
   * @param temPdf o PDF da prova ou do livro já está no sistema
   * @param minha foi a própria pessoa que pediu
   * @param finalizada quem pediu indicou que viu o resultado
   * @param paraMim é do setor da pessoa: aparece na fila dela
   */
  public record Vista(
      long id,
      @JsonUnwrapped Solicitacao.Dados dados,
      Situacao situacao,
      boolean finalizada,
      Instant em,
      String por,
      String livro,
      String turma,
      boolean temPdf,
      boolean minha,
      boolean paraMim,
      boolean podeAtender,
      boolean podeCancelar,
      boolean podeFinalizar,
      List<Passo> historico) {}

  public record LivroParaPedir(
      long id, String nome, List<String> provas, List<String> provasComPdf, boolean pdf) {}

  public record TurmaParaPedir(long id, String nome, long livroId) {}

  public record Opcoes(List<LivroParaPedir> livros, List<TurmaParaPedir> turmas) {}

  private final SolicitacaoRepository solicitacoes;
  private final Passos passos;
  private final Catalogo catalogo;
  private final PdfsDosLivros pdfs;
  private final LeituraDeTurmas turmas;
  private final TurmasEmAula nomesDasTurmas;
  private final Avisos avisos;
  private final Fila fila;

  Solicitacoes(
      SolicitacaoRepository solicitacoes,
      Passos passos,
      Catalogo catalogo,
      PdfsDosLivros pdfs,
      LeituraDeTurmas turmas,
      TurmasEmAula nomesDasTurmas,
      Avisos avisos,
      Fila fila) {
    this.solicitacoes = solicitacoes;
    this.passos = passos;
    this.catalogo = catalogo;
    this.pdfs = pdfs;
    this.turmas = turmas;
    this.nomesDasTurmas = nomesDasTurmas;
    this.avisos = avisos;
    this.fila = fila;
  }

  @Transactional(readOnly = true)
  public List<Vista> listar(UsuarioAtual quem) {
    return montar(
        quem.cargo().total()
            ? solicitacoes.findAllByOrderById()
            : solicitacoes.findByAutorIdOrSetorInOrderById(
                quem.colaboradorId(),
                Arrays.stream(Setor.values())
                    .filter(s -> s.cargos().contains(quem.cargo()))
                    .toList()),
        quem);
  }

  @Transactional(readOnly = true)
  public Vista ver(long id, UsuarioAtual quem) {
    return montar(achar(id, quem), quem);
  }

  /** Livros e turmas para escolher no pedido. */
  @Transactional(readOnly = true)
  public Opcoes opcoes(UsuarioAtual quem) {
    Map<Long, List<String>> provas = catalogo.provasEmUso();
    Map<Long, DoLivro> comPdf = pdfs.todos();
    return new Opcoes(
        catalogo.livros().values().stream()
            .filter(LivroResumo::disponivel)
            .sorted(Comparator.comparingLong(LivroResumo::id))
            .map(l -> {
              List<String> dele = provas.getOrDefault(l.id(), List.of());
              DoLivro pdf = comPdf.getOrDefault(l.id(), DoLivro.NENHUM);
              return new LivroParaPedir(
                  l.id(),
                  l.nome(),
                  dele,
                  dele.stream().filter(pdf.provas()::containsKey).toList(),
                  pdf.pdf() != null);
            })
            .toList(),
        turmas.listar(quem).stream()
            .filter(LeituraDeTurmas.Resumo::emAndamento)
            .map(t -> new TurmaParaPedir(t.id(), t.nome(), t.livroId()))
            .toList());
  }

  public Vista pedir(Solicitacao.Dados d, UsuarioAtual quem) {
    fila.entrar();
    Solicitacao s =
        solicitacoes.saveAndFlush(
            new Solicitacao(conferir(d, quem), quem.colaboradorId(), quem.nome(), agora()));
    passos.anotar(s.id(), new Passo(s.em(), s.por(), Situacao.ABERTA.name(), ""));
    avisarSetor(s, d.urgente() ? "SOLICITACAO_URGENTE" : "SOLICITACAO_NOVA", quem);
    return montar(s, quem);
  }

  /**
   * @param texto recado junto da mudança; ao recusar, o motivo é obrigatório
   */
  public Vista mudar(long id, Situacao nova, String texto, UsuarioAtual quem) {
    fila.entrar();
    Solicitacao s = achar(id, quem);
    if (nova == Situacao.CANCELADA ? !cancela(s, quem) : !s.atendidaPor(quem.cargo()))
      throw new Falha(403, "sem_permissao");
    Falha.exigir(nova != Situacao.ABERTA);
    s.mudar(nova);
    // Quem pediu precisa saber por que não foi atendido.
    Falha.exigir(nova != Situacao.RECUSADA || !texto.isEmpty());
    solicitacoes.flush();
    passos.anotar(id, new Passo(agora(), quem.nome(), nova.name(), texto));
    // Alguém já cuidou: o aviso sai da lista dos colegas do setor.
    avisos.darBaixa(chave(s), s.dados().setor().cargos());
    String aviso = "SOLICITACAO_" + nova;
    if (nova == Situacao.CANCELADA) avisarSetor(s, aviso, quem);
    if (!minha(s, quem)) avisarAutor(s, aviso, quem);
    return montar(s, quem);
  }

  /** Só quem pediu, depois de realizada ou recusada. Ninguém é avisado: fica no andamento. */
  public Vista finalizar(long id, UsuarioAtual quem) {
    fila.entrar();
    Solicitacao s = achar(id, quem);
    if (!minha(s, quem)) throw new Falha(403, "sem_permissao");
    s.finalizar();
    solicitacoes.flush();
    passos.anotar(id, new Passo(agora(), quem.nome(), FINALIZADA, ""));
    return montar(s, quem);
  }

  public Vista escrever(long id, String texto, UsuarioAtual quem) {
    fila.entrar();
    Solicitacao s = achar(id, quem);
    Falha.exigir(!texto.isEmpty());
    passos.anotar(id, new Passo(agora(), quem.nome(), MENSAGEM, texto));
    if (minha(s, quem)) avisarSetor(s, "SOLICITACAO_MENSAGEM", quem);
    else avisarAutor(s, "SOLICITACAO_MENSAGEM", quem);
    return montar(s, quem);
  }

  /** Guarda só o que vale para o tipo: trocar o tipo na tela não deixa resto do anterior. */
  private Solicitacao.Dados conferir(Solicitacao.Dados d, UsuarioAtual quem) {
    boolean impressao = d.tipo().deImpressao();
    if (impressao) {
      Falha.exigir(d.livroId() != null && catalogo.livros().containsKey(d.livroId()));
      Falha.exigir(d.copias() != null);
      if (d.tipo() == Tipo.PROVA)
        Falha.exigir(
            d.prova() != null
                && catalogo.provasEmUso().getOrDefault(d.livroId(), List.of()).contains(d.prova()));
      else Falha.exigir(ListaDePaginas.vale(d.paginas(), Paginas.MAXIMO));
    } else Falha.exigir(!d.assunto().isEmpty());
    Falha.exigir(d.prazo() == null || !d.prazo().isBefore(Datas.hoje()));
    Falha.exigir(
        d.turmaId() == null
            || turmas.listar(quem).stream().anyMatch(t -> t.id() == d.turmaId().longValue()));
    return new Solicitacao.Dados(
        d.tipo(),
        d.setor(),
        impressao ? d.livroId() : null,
        d.tipo() == Tipo.PROVA ? d.prova() : null,
        d.tipo() == Tipo.PAGINAS ? d.paginas() : "",
        impressao ? d.copias() : null,
        d.turmaId(),
        impressao ? "" : d.assunto(),
        d.detalhe(),
        d.prazo(),
        d.urgente());
  }

  /** Para quem não fez nem recebe, o pedido não existe. */
  private Solicitacao achar(long id, UsuarioAtual quem) {
    return solicitacoes
        .findById(id)
        .filter(s -> s.visivelPara(quem.colaboradorId(), quem.cargo()))
        .orElseThrow(Falha::naoEncontrado);
  }

  private void avisarSetor(Solicitacao s, String texto, UsuarioAtual quem) {
    avisos.aosCargos(s.dados().setor().cargos(), VER, aviso(s, texto, quem), quem);
  }

  private void avisarAutor(Solicitacao s, String texto, UsuarioAtual quem) {
    avisos.aEquipe(List.of(s.autorId()), aviso(s, texto, quem), quem);
  }

  private Aviso aviso(Solicitacao s, String texto, UsuarioAtual quem) {
    Solicitacao.Dados d = s.dados();
    return new Aviso(
        Aviso.Tipo.SOLICITACAO,
        texto,
        Map.of(
            "nome", quem.nome(),
            "solicitacao", d.tipo().name(),
            "livro", d.livroId() == null ? "" : catalogo.livros().get(d.livroId()).nome(),
            "prova", d.prova() == null ? "" : d.prova(),
            "paginas", d.paginas(),
            "assunto", d.assunto()),
        "/solicitacoes/" + s.id(),
        chave(s));
  }

  private static String chave(Solicitacao s) {
    return "solicitacao:" + s.id();
  }

  private static boolean minha(Solicitacao s, UsuarioAtual quem) {
    return s.autorId() == quem.colaboradorId();
  }

  /** Desistir é de quem pediu. O administrador cancela a de qualquer pessoa (D128). */
  private static boolean cancela(Solicitacao s, UsuarioAtual quem) {
    return minha(s, quem) || quem.cargo() == Cargo.ADMINISTRADOR;
  }

  private static Instant agora() {
    return Instant.now().truncatedTo(ChronoUnit.MICROS);
  }

  private static boolean temPdf(Solicitacao.Dados d, Map<Long, DoLivro> comPdf) {
    if (d.livroId() == null) return false;
    DoLivro l = comPdf.getOrDefault(d.livroId(), DoLivro.NENHUM);
    return d.prova() == null ? l.pdf() != null : l.provas().containsKey(d.prova());
  }

  private Vista montar(Solicitacao s, UsuarioAtual quem) {
    return montar(List.of(s), quem).getFirst();
  }

  private List<Vista> montar(List<Solicitacao> l, UsuarioAtual quem) {
    Map<Long, LivroResumo> livros = catalogo.livros();
    Map<Long, String> nomes =
        nomesDasTurmas.nomes(
            l.stream()
                .map(s -> s.dados().turmaId())
                .filter(x -> x != null)
                .collect(Collectors.toSet()));
    Map<Long, DoLivro> comPdf = pdfs.todos();
    Map<Long, List<Passo>> historico = passos.de(l.stream().map(Solicitacao::id).toList());
    return l.stream()
        .map(s -> {
          Solicitacao.Dados d = s.dados();
          return new Vista(
              s.id(),
              d,
              s.situacao(),
              s.finalizada(),
              s.em(),
              s.por(),
              d.livroId() == null ? "" : livros.get(d.livroId()).nome(),
              d.turmaId() == null ? "" : nomes.get(d.turmaId()),
              temPdf(d, comPdf),
              minha(s, quem),
              d.setor().cargos().contains(quem.cargo()),
              s.atendidaPor(quem.cargo()),
              cancela(s, quem),
              minha(s, quem) && s.podeFinalizar(),
              historico.getOrDefault(s.id(), List.of()));
        })
        .toList();
  }
}
