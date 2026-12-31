package br.com.cca.gestao.lgpd.aplicacao;

import br.com.cca.gestao.acesso.aplicacao.Reautenticacao;
import br.com.cca.gestao.alunos.aplicacao.TitularesDosAlunos;
import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.privacidade.DadosPessoais;
import br.com.cca.gestao.compartilhado.privacidade.Secao;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import br.com.cca.gestao.equipe.aplicacao.TitularesDaEquipe;
import br.com.cca.gestao.lgpd.dominio.PedidoLgpd;
import br.com.cca.gestao.lgpd.infra.PedidoRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Pedidos dos titulares, cópia dos dados e o que a direção precisa decidir. */
@Service
@Transactional
public class Lgpd {
  private static final String PALAVRA = "ANONIMIZAR";

  /** Como a pessoa lê: primeiro quem ela é, depois os estudos, depois os papéis. */
  private static final List<String> ORDEM =
      List.of(
          "cadastro",
          "responsaveis",
          "alunos",
          "ausencias",
          "acesso",
          "solicitacoes",
          "turmas",
          "nivelamentos",
          "notas",
          "presencas",
          "reposicoes",
          "observacoes",
          "tarefas",
          "anotacoes",
          "resultados",
          "documentos",
          "contratos",
          "pedidos_livros",
          "champions",
          "clube",
          "thematic",
          "imagem");

  public record Pedido(
      long id,
      PedidoLgpd.Tipo tipo,
      Titular titular,
      String solicitante,
      String detalhe,
      Instant em,
      LocalDate prazo,
      PedidoLgpd.Situacao situacao,
      String resposta,
      String por,
      Instant concluidoEm) {}

  /**
   * @param vencidos parados há mais tempo que o prazo de guarda
   */
  public record Painel(
      List<Pedido> pedidos,
      List<TitularesDosAlunos.Parado> vencidos,
      int retencaoAnos,
      List<TitularesDosAlunos.Basico> semAutorizacao) {}

  private record Chave(Titular.Tipo tipo, long id) {}

  private final PedidoRepository pedidos;
  private final TitularesDosAlunos alunos;
  private final TitularesDaEquipe equipe;
  private final List<DadosPessoais> modulos;
  private final Anonimizador anonimizador;
  private final Reautenticacao senhaDeNovo;
  private final Configuracoes configuracoes;
  private final Auditoria auditoria;

  Lgpd(
      PedidoRepository pedidos,
      TitularesDosAlunos alunos,
      TitularesDaEquipe equipe,
      List<DadosPessoais> modulos,
      Anonimizador anonimizador,
      Reautenticacao senhaDeNovo,
      Configuracoes configuracoes,
      Auditoria auditoria) {
    this.pedidos = pedidos;
    this.alunos = alunos;
    this.equipe = equipe;
    this.modulos = modulos;
    this.anonimizador = anonimizador;
    this.senhaDeNovo = senhaDeNovo;
    this.configuracoes = configuracoes;
    this.auditoria = auditoria;
  }

  @Transactional(readOnly = true)
  public Painel painel() {
    Map<Chave, Titular> donos =
        todos().collect(Collectors.toMap(t -> new Chave(t.tipo(), t.id()), Function.identity()));
    int anos = configuracoes.seguranca().retencaoAnos();
    return new Painel(
        pedidos.findAllByOrderByIdDesc().stream()
            .map(p -> visto(p, donos.get(new Chave(p.titularTipo(), p.titularId()))))
            .toList(),
        alunos.paradosAntesDe(Datas.hoje().minusYears(anos)),
        anos,
        alunos.comFotoSemAutorizacao());
  }

  @Transactional(readOnly = true)
  public List<Titular> titulares() {
    return todos().filter(t -> !t.anonimizado()).toList();
  }

  private Stream<Titular> todos() {
    return Stream.concat(alunos.todos().stream(), equipe.todos().stream());
  }

  private Titular titular(Titular.Tipo tipo, long id) {
    return (tipo == Titular.Tipo.equipe ? equipe.achar(id) : alunos.achar(tipo, id))
        .orElseThrow(Falha::naoEncontrado);
  }

  public Pedido registrar(
      PedidoLgpd.Tipo tipo,
      Titular.Tipo dono,
      long id,
      String solicitante,
      String detalhe,
      UsuarioAtual quem) {
    Titular t = titular(dono, id);
    if (t.anonimizado()) throw new Falha(409, "anonimizado");
    return visto(
        pedidos.saveAndFlush(
            new PedidoLgpd(
                tipo, t, solicitante.strip(), detalhe.strip(), Datas.hoje(), quem.nome())),
        t);
  }

  @Transactional(readOnly = true)
  public Pedido pedido(long id) {
    PedidoLgpd p = pedidos.findById(id).orElseThrow(Falha::naoEncontrado);
    return visto(p, titular(p.titularTipo(), p.titularId()));
  }

  public Pedido concluir(long id, PedidoLgpd.Situacao situacao, String resposta) {
    PedidoLgpd p = pedidos.travar(id).orElseThrow(Falha::naoEncontrado);
    p.concluir(situacao, resposta.strip());
    return visto(p, titular(p.titularTipo(), p.titularId()));
  }

  private static Pedido visto(PedidoLgpd p, Titular t) {
    return new Pedido(
        p.id(),
        p.tipo(),
        t,
        p.solicitante(),
        p.detalhe(),
        p.em(),
        p.prazo(),
        p.situacao(),
        p.resposta(),
        p.por(),
        p.concluidoEm());
  }

  /** Tudo o que o sistema guarda sobre a pessoa. Quem baixou fica na auditoria. */
  public List<Secao> exportar(Titular.Tipo tipo, long id) {
    titular(tipo, id);
    List<Secao> l =
        modulos.stream()
            .flatMap(m -> m.exportar(tipo, id).stream())
            .filter(s -> !s.linhas().isEmpty())
            .sorted(Comparator.comparingInt(s -> ORDEM.indexOf(s.id())))
            .toList();
    auditoria.registrar(
        Auditoria.Acao.EXPORTOU,
        new Auditavel.Registro("seguranca", "titular", "" + id, tipo.name(), id, "", null),
        List.of());
    return l;
  }

  /** Fora de transação: a senha errada precisa contar mesmo quando nada é feito. */
  @Transactional(propagation = Propagation.NOT_SUPPORTED)
  public Titular anonimizar(
      Titular.Tipo tipo, long id, String senha, String palavra, UsuarioAtual quem) {
    Falha.exigir(tipo != Titular.Tipo.equipe);
    anonimizador.conferir(tipo, id);
    senhaDeNovo.conferir(quem, senha);
    if (!PALAVRA.equals(palavra)) throw new Falha(400, "palavra_incorreta");
    anonimizador.anonimizar(tipo, id);
    return titular(tipo, id);
  }
}
