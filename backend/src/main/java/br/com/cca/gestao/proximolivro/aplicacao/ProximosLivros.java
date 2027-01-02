package br.com.cca.gestao.proximolivro.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.AlunosVisiveis;
import br.com.cca.gestao.alunos.aplicacao.AlunosVisiveis.Visto;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.LivroResumo;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.gerador.aplicacao.ComprasDeLivros;
import br.com.cca.gestao.gerador.aplicacao.ComprasDeLivros.Compra;
import br.com.cca.gestao.gerador.aplicacao.ComprasDeLivros.Enviado;
import br.com.cca.gestao.planejamento.aplicacao.Andamentos;
import br.com.cca.gestao.planejamento.aplicacao.Andamentos.NoLivro;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula.LivroEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula.Passagem;
import java.text.Collator;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Quem precisa do próximo livro, e quem já pediu (D149). */
@Service
@Transactional
public class ProximosLivros {
  /** Com esta parte do livro feita, em %, a turma entra na lista. */
  private static final int MINIMO = 80;

  public record Opcao(long id, String nome) {}

  public record Escolha(long id, String nome, String idioma) {}

  /**
   * @param turmaId {@code null}, como a turma, quando quem comprou já saiu dela
   * @param percentual {@code null} sem turma ou sem o total de páginas do livro
   * @param idioma do livro: quem pede pode trocar por outro do mesmo idioma
   * @param livroId o da sequência ou, com a compra, o comprado; {@code null} se a coleção acabou
   * @param compra {@code null} enquanto falta pedir
   */
  public record Linha(
      long alunoId,
      String aluno,
      String codigo,
      Long turmaId,
      String turma,
      String emoji,
      Double percentual,
      String idioma,
      String livroAtual,
      Long livroId,
      String livro,
      Compra compra) {
    @Override
    public String toString() {
      return "Linha[" + alunoId + "]";
    }
  }

  /**
   * @param pedidos os que faltam, por turma e nome; depois os feitos, do mais novo ao mais antigo
   * @param semTotal livros em uso sem o total de páginas: a turma deles nunca chega ao mínimo
   */
  public record Painel(int minimo, List<Linha> pedidos, List<Opcao> semTotal) {}

  private final Andamentos andamentos;
  private final Catalogo catalogo;
  private final AlunosVisiveis alunos;
  private final ComprasDeLivros compras;
  private final Fila fila;

  ProximosLivros(
      Andamentos andamentos,
      Catalogo catalogo,
      AlunosVisiveis alunos,
      ComprasDeLivros compras,
      Fila fila) {
    this.andamentos = andamentos;
    this.catalogo = catalogo;
    this.alunos = alunos;
    this.compras = compras;
    this.fila = fila;
  }

  @Transactional(readOnly = true)
  public Painel painel(UsuarioAtual quem) {
    return montar(quem);
  }

  @Transactional(readOnly = true)
  public List<Linha> doAluno(long id, UsuarioAtual quem) {
    return montar(quem).pedidos.stream().filter(l -> l.alunoId == id).toList();
  }

  public Painel solicitar(long alunoId, long livroId, Enviado e, UsuarioAtual quem) {
    fila.entrar();
    List<Linha> dele = doAluno(alunoId, quem);
    boolean falta =
        dele.stream()
            .filter(l -> l.compra == null)
            .anyMatch(l -> Long.valueOf(livroId).equals(l.livroId) || serve(l, livroId));
    if (dele.stream().anyMatch(l -> l.compra != null && l.livroId == livroId))
      throw new Falha(409, "livro_ja_solicitado");
    Falha.exigir(falta);
    compras.registrar(alunoId, livroId, e, quem);
    return montar(quem);
  }

  /** Quem fez nivelamento pode ir para um livro fora da sequência da turma. */
  private boolean serve(Linha l, long livroId) {
    return escolhas().stream()
        .anyMatch(
            x -> x.id == livroId && x.idioma.equals(l.idioma) && !x.nome.equals(l.livroAtual));
  }

  /** Os livros que se podem pedir. */
  @Transactional(readOnly = true)
  public List<Escolha> escolhas() {
    return catalogo.livros().values().stream()
        .filter(l -> l.disponivel() && !l.aDefinir())
        .sorted(Comparator.comparing(LivroResumo::id))
        .map(l -> new Escolha(l.id(), l.nome(), l.idioma()))
        .toList();
  }

  public Painel corrigir(long id, long livroId, Enviado e, UsuarioAtual quem) {
    fila.entrar();
    Linha l =
        montar(quem).pedidos.stream()
            .filter(x -> x.compra != null && x.compra.id() == id)
            .findFirst()
            .orElseThrow(Falha::naoEncontrado);
    Falha.exigir(l.livroId == livroId || serve(l, livroId));
    compras.corrigir(id, livroId, e);
    return montar(quem);
  }

  public Painel desfazer(long id, UsuarioAtual quem) {
    compras.desfazer(id);
    return montar(quem);
  }

  private Painel montar(UsuarioAtual quem) {
    Map<Long, LivroResumo> livros = catalogo.livros();
    Map<Long, Visto> pessoas =
        alunos.listar(quem).stream()
            .filter(a -> !a.anonimizado())
            .collect(Collectors.toMap(Visto::id, a -> a));
    List<NoLivro> turmas =
        andamentos.ativas().stream()
            .filter(n -> !livros.get(n.turma().livro().livroId()).aDefinir())
            .toList();
    List<Compra> feitas = compras.todas();
    Map<Long, List<Compra>> porAluno =
        feitas.stream().collect(Collectors.groupingBy(Compra::alunoId));

    List<Linha> faltam = new ArrayList<>();
    for (NoLivro n : turmas)
      for (Passagem p : n.turma().passagens()) {
        Visto a = pessoas.get(p.alunoId());
        if (p.fim() != null || a == null || !a.ativo()) continue;
        List<Compra> dele = porAluno.getOrDefault(a.id(), List.of());
        LivroResumo atual = livros.get(n.turma().livro().livroId());
        if (comecouSem(n.turma(), p) && !tem(dele, atual.id()))
          faltam.add(linha(a, n, atual, atual, null));
        if (!noFim(n) || atual.ultimoDoCurso()) continue;
        LivroResumo proximo = atual.proximoId() == null ? null : livros.get(atual.proximoId());
        boolean pediu =
            proximo != null && tem(dele, proximo.id()) || escolheu(dele, n.turma(), p, livros);
        if (!pediu) faltam.add(linha(a, n, atual, proximo, null));
      }
    Collator alfabetica = Collator.getInstance(Locale.of("pt", "BR"));
    faltam.sort(
        Comparator.comparing(Linha::turma, alfabetica).thenComparing(Linha::aluno, alfabetica));

    for (Compra c : feitas) {
      Visto a = pessoas.get(c.alunoId());
      if (a == null) continue;
      LivroResumo livro = livros.get(c.livroId());
      NoLivro n =
          turmas.stream()
              .filter(x -> x.turma().idiomaId() == livro.idiomaId() && x.turma().temAgora(a.id()))
              .findFirst()
              .orElse(null);
      LivroResumo atual = n == null ? null : livros.get(n.turma().livro().livroId());
      faltam.add(linha(a, n, atual, livro, c));
    }
    return new Painel(MINIMO, List.copyOf(faltam), semTotal(turmas, livros));
  }

  private static boolean noFim(NoLivro n) {
    return n.percentual() != null && n.percentual() >= MINIMO;
  }

  /** A turma já virou o livro, e quem veio com ela ainda não comprou: não some da lista. */
  private static boolean comecouSem(TurmaEmAula t, Passagem p) {
    List<LivroEmAula> l = t.livros();
    return l.size() > 1
        && l.get(l.size() - 2).livroId() != t.livro().livroId()
        && p.inicio().isBefore(t.livro().inicio());
  }

  private static boolean tem(List<Compra> dele, long livroId) {
    return dele.stream().anyMatch(c -> c.livroId() == livroId);
  }

  /** Outro livro, pedido enquanto estava neste: nivelamento, ou a coleção acabou. */
  private static boolean escolheu(
      List<Compra> dele, TurmaEmAula t, Passagem p, Map<Long, LivroResumo> livros) {
    return dele.stream()
        .anyMatch(c ->
            c.livroId() != t.livro().livroId()
                && livros.get(c.livroId()).idiomaId() == t.idiomaId()
                && !c.data().isBefore(t.livro().inicio())
                && !c.data().isBefore(p.inicio()));
  }

  private static Linha linha(
      Visto a, NoLivro n, LivroResumo atual, LivroResumo livro, Compra compra) {
    return new Linha(
        a.id(),
        a.nome(),
        a.codigo(),
        n == null ? null : n.turma().id(),
        n == null ? "" : n.turma().nome(),
        n == null ? "" : n.turma().emoji(),
        n == null ? null : n.percentual(),
        (livro == null ? atual : livro).idioma(),
        atual == null ? "" : atual.nome(),
        livro == null ? null : livro.id(),
        livro == null ? "" : livro.nome(),
        compra);
  }

  private static List<Opcao> semTotal(List<NoLivro> turmas, Map<Long, LivroResumo> livros) {
    return turmas.stream()
        .filter(n -> n.turma().passagens().stream().anyMatch(p -> p.fim() == null))
        .map(n -> livros.get(n.turma().livro().livroId()))
        .filter(l -> l.paginas() == null && !l.ultimoDoCurso())
        .distinct()
        .sorted(Comparator.comparing(LivroResumo::id))
        .map(l -> new Opcao(l.id(), l.nome()))
        .toList();
  }
}
