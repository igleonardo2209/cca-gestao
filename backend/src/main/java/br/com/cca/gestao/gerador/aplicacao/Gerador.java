package br.com.cca.gestao.gerador.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.AlunosVisiveis;
import br.com.cca.gestao.alunos.aplicacao.AlunosVisiveis.Visto;
import br.com.cca.gestao.calendario.aplicacao.EventosDaEscola;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.catalogo.aplicacao.Livros;
import br.com.cca.gestao.catalogo.aplicacao.PdfsDosLivros.Pdf;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Horario;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.equipe.aplicacao.Professor;
import br.com.cca.gestao.gerador.dominio.Material;
import br.com.cca.gestao.gerador.dominio.PedidoDeLivro;
import br.com.cca.gestao.gerador.infra.MaterialRepository;
import br.com.cca.gestao.gerador.infra.PedidoDeLivroRepository;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.text.Collator;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** O que as folhas para imprimir precisam, e as listas de materiais e de livros pedidos. */
@Service
@Transactional
public class Gerador {
  /**
   * @param livroId {@code null} enquanto a turma está com o livro a definir
   * @param avaliacao a pontuação com que a turma começou o livro, a mesma do boletim
   */
  public record TurmaDoGerador(
      long id,
      String nome,
      String emoji,
      String idioma,
      Long livroId,
      Livros.AvaliacaoVista avaliacao,
      String professor,
      List<Horario> horarios,
      List<String> alunos) {}

  public record LivroDoGerador(
      long id,
      String nome,
      String idioma,
      Livros.AvaliacaoVista avaliacao,
      Pdf pdf,
      Map<String, Pdf> provas,
      Map<String, Pdf> gabaritos) {}

  public record AlunoDoGerador(long id, String nome, String codigo) {}

  /**
   * @param podeMudar quem escreveu, ou quem alcança a escola inteira
   */
  public record MaterialVisto(
      long id, @JsonUnwrapped Material.Dados dados, String por, Instant em, boolean podeMudar) {}

  public record PedidoVisto(
      long id,
      long alunoId,
      long livroId,
      String chegada,
      String entrega,
      String aluno,
      String livro,
      String por,
      Instant em,
      boolean podeMudar) {}

  public record Painel(
      List<TurmaDoGerador> turmas,
      List<LivroDoGerador> livros,
      List<String> professores,
      List<EventosDaEscola.Folha> eventos,
      List<AlunoDoGerador> alunos,
      List<MaterialVisto> materiais,
      List<PedidoVisto> pedidos) {}

  private final MaterialRepository materiais;
  private final PedidoDeLivroRepository pedidos;
  private final LeituraDeTurmas turmas;
  private final LivrosDasTurmas livrosDasTurmas;
  private final AlunosVisiveis alunos;
  private final Livros livros;
  private final Equipe equipe;
  private final EventosDaEscola eventos;
  private final Fila fila;

  Gerador(
      MaterialRepository materiais,
      PedidoDeLivroRepository pedidos,
      LeituraDeTurmas turmas,
      LivrosDasTurmas livrosDasTurmas,
      AlunosVisiveis alunos,
      Livros livros,
      Equipe equipe,
      EventosDaEscola eventos,
      Fila fila) {
    this.materiais = materiais;
    this.pedidos = pedidos;
    this.turmas = turmas;
    this.livrosDasTurmas = livrosDasTurmas;
    this.alunos = alunos;
    this.livros = livros;
    this.equipe = equipe;
    this.eventos = eventos;
    this.fila = fila;
  }

  @Transactional(readOnly = true)
  public Painel ver(UsuarioAtual quem) {
    return montar(quem);
  }

  private Painel montar(UsuarioAtual quem) {
    Collator alfabetica = Collator.getInstance(Locale.of("pt", "BR"));
    List<LeituraDeTurmas.Resumo> ativas =
        turmas.listar(quem).stream().filter(LeituraDeTurmas.Resumo::ativa).toList();
    Map<Long, Livros.AvaliacaoVista> avaliacoes = avaliacoes(ativas);
    List<Visto> visiveis = alunos.listar(quem);
    Map<Long, String> nomes = nomes(visiveis);
    List<Livros.Completo> todos = livros.listar();
    Map<Long, String> nomeDoLivro =
        todos.stream().collect(Collectors.toMap(Livros.Completo::id, Livros.Completo::nome));
    return new Painel(
        ativas.stream()
            .map(t ->
                new TurmaDoGerador(
                    t.id(),
                    t.nome(),
                    t.emoji(),
                    t.idioma(),
                    aDefinir(t.livro()) ? null : t.livroId(),
                    avaliacoes.get(t.id()),
                    t.professor(),
                    t.horarios(),
                    t.alunoIds().stream()
                        .map(nomes::get)
                        .filter(Objects::nonNull)
                        .sorted(alfabetica)
                        .toList()))
            .sorted(Comparator.comparing(TurmaDoGerador::nome, alfabetica))
            .toList(),
        todos.stream()
            .filter(l -> !aDefinir(l.nome()))
            .map(l ->
                new LivroDoGerador(
                    l.id(),
                    l.nome(),
                    l.idioma(),
                    l.ativo(),
                    l.pdf(),
                    l.provasPdf(),
                    l.gabaritosPdf()))
            .toList(),
        equipe.professoresAtivos().stream().map(Professor::nome).sorted(alfabetica).toList(),
        eventos.paraImprimir(),
        visiveis.stream()
            .filter(Visto::ativo)
            .map(a -> new AlunoDoGerador(a.id(), a.nome(), a.codigo()))
            .sorted(Comparator.comparing(AlunoDoGerador::nome, alfabetica))
            .toList(),
        materiais.findAllByOrderById().stream()
            .map(m ->
                new MaterialVisto(m.id(), m.dados(), m.por(), m.em(), podeMudar(m.autorId(), quem)))
            .toList(),
        pedidos.findAllByOrderById().stream()
            // Traz nome de aluno: quem só alcança as próprias turmas vê apenas os delas.
            .filter(p -> nomes.containsKey(p.dados().alunoId()))
            .map(p -> {
              PedidoDeLivro.Dados d = p.dados();
              return new PedidoVisto(
                  p.id(),
                  d.alunoId(),
                  d.livroId(),
                  Datas.texto(d.chegada()),
                  Datas.texto(d.entrega()),
                  nomes.get(d.alunoId()),
                  nomeDoLivro.get(d.livroId()),
                  p.por(),
                  p.em(),
                  podeMudar(p.autorId(), quem));
            })
            .toList());
  }

  /** Por turma. Não é a do livro: ela pode ter mudado depois que a turma começou. */
  private Map<Long, Livros.AvaliacaoVista> avaliacoes(List<LeituraDeTurmas.Resumo> ativas) {
    Map<Long, Long> esquemas =
        livrosDasTurmas.das(ativas.stream().map(LeituraDeTurmas.Resumo::id).toList()).stream()
            .filter(t -> !t.passado() && t.esquemaId() != null)
            .collect(Collectors.toMap(TurmaNoLivro::turmaId, TurmaNoLivro::esquemaId));
    Map<Long, Livros.AvaliacaoVista> vistas = livros.avaliacoes(Set.copyOf(esquemas.values()));
    return esquemas.entrySet().stream()
        .collect(Collectors.toMap(Map.Entry::getKey, e -> vistas.get(e.getValue())));
  }

  public Painel pedirMaterial(Material.Dados d, UsuarioAtual quem) {
    materiais.saveAndFlush(new Material(d, quem.colaboradorId(), quem.nome(), agora()));
    return montar(quem);
  }

  public Painel apagarMaterial(long id, UsuarioAtual quem) {
    fila.entrar();
    Material m = materiais.findById(id).orElseThrow(Falha::naoEncontrado);
    exigirDono(m.autorId(), quem);
    materiais.delete(m);
    materiais.flush();
    return montar(quem);
  }

  public Painel pedirLivro(PedidoDeLivro.Dados d, UsuarioAtual quem) {
    fila.entrar();
    conferir(d, quem);
    pedidos.saveAndFlush(new PedidoDeLivro(d, quem.colaboradorId(), quem.nome(), agora()));
    return montar(quem);
  }

  public Painel mudarPedido(long id, PedidoDeLivro.Dados d, UsuarioAtual quem) {
    fila.entrar();
    PedidoDeLivro p = achar(id, quem);
    conferir(d, quem);
    p.mudar(d);
    pedidos.flush();
    return montar(quem);
  }

  public Painel apagarPedido(long id, UsuarioAtual quem) {
    fila.entrar();
    PedidoDeLivro p = achar(id, quem);
    if (p.pagamento() != null) throw new Falha(409, "livro_pago");
    pedidos.delete(p);
    pedidos.flush();
    return montar(quem);
  }

  /** De aluno fora do alcance da pessoa, o pedido não existe. */
  private PedidoDeLivro achar(long id, UsuarioAtual quem) {
    PedidoDeLivro p = pedidos.findById(id).orElseThrow(Falha::naoEncontrado);
    if (!nomes(alunos.listar(quem)).containsKey(p.dados().alunoId())) throw Falha.naoEncontrado();
    exigirDono(p.autorId(), quem);
    return p;
  }

  private void conferir(PedidoDeLivro.Dados d, UsuarioAtual quem) {
    Falha.exigir(nomes(alunos.listar(quem)).containsKey(d.alunoId()));
    Falha.exigir(
        livros.listar().stream().anyMatch(l -> l.id() == d.livroId() && !aDefinir(l.nome())));
  }

  private boolean podeMudar(long autorId, UsuarioAtual quem) {
    return alunos.todos(quem) || autorId == quem.colaboradorId();
  }

  private void exigirDono(long autorId, UsuarioAtual quem) {
    if (!podeMudar(autorId, quem)) throw new Falha(403, "sem_permissao");
  }

  private static Map<Long, String> nomes(List<Visto> l) {
    return l.stream()
        .filter(a -> !a.anonimizado())
        .collect(Collectors.toMap(Visto::id, Visto::nome));
  }

  private static boolean aDefinir(String livro) {
    return livro.equals(Catalogo.A_DEFINIR);
  }

  private static Instant agora() {
    return Instant.now().truncatedTo(ChronoUnit.MILLIS);
  }
}
