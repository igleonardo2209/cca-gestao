package br.com.cca.gestao.avaliacoes.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.avaliacoes.aplicacao.Quadro.Avaliacao;
import br.com.cca.gestao.avaliacoes.aplicacao.Quadro.DoAluno;
import br.com.cca.gestao.avaliacoes.dominio.Calculo;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoLivro;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoProva;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.SituacaoProva;
import br.com.cca.gestao.avaliacoes.infra.Notas.Nota;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.CriterioDaProva;
import br.com.cca.gestao.catalogo.aplicacao.PdfsDosLivros;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Decimais;
import br.com.cca.gestao.compartilhado.valor.Horario;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.frequencia.aplicacao.ResumoTarefas;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.math.BigDecimal;
import java.text.Collator;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** As notas como aparecem nas telas. */
@Service
@Transactional(readOnly = true)
public class LeituraDeNotas {
  static final String VER = "avaliacoes:ver";
  static final String LANCAR = "notas:lancar";

  /**
   * @param faltando notas que faltam nas provas já começadas
   */
  public record TurmaNoPainel(
      long id,
      String nome,
      String emoji,
      String codigo,
      String idioma,
      String livro,
      String nivel,
      String professor,
      LeituraDeTurmas.Substituto substituto,
      List<Horario> horarios,
      String chave,
      BigDecimal media,
      int emRecuperacao,
      int faltando,
      boolean semAvaliacao) {}

  /**
   * @param turmaId turma e livro, como na chave
   * @param prova a partir de 1
   */
  public record AlunoEmRecuperacao(
      long id,
      String codigo,
      String nome,
      String turmaId,
      String turma,
      int prova,
      String unidades,
      BigDecimal total,
      boolean completa,
      List<String> abaixo) {}

  public record Painel(List<TurmaNoPainel> turmas, List<AlunoEmRecuperacao> recuperacao) {}

  public record LivroVisto(String chave, String livro, boolean atual, boolean semAvaliacao) {}

  public record AlunoDaGrade(
      long id,
      String codigo,
      String nome,
      List<ResultadoProva> provas,
      @JsonUnwrapped ResultadoLivro doLivro) {}

  public record Grade(
      String chave,
      String nome,
      List<LivroVisto> livros,
      String livro,
      String professor,
      List<String> provas,
      BigDecimal mediaMinima,
      boolean semAvaliacao,
      boolean podeLancar,
      List<AlunoDaGrade> alunos) {}

  public record CriterioVisto(String nome, BigDecimal pontos, BigDecimal minimo) {}

  public record AvaliacaoVista(
      Long id,
      String criterio,
      String nome,
      String descricao,
      LocalDate data,
      BigDecimal maximo,
      BigDecimal peso,
      String professor,
      boolean comNotas,
      Long thematicId) {}

  public record Tentativa(BigDecimal valor, LocalDate data) {}

  /**
   * @param melhor a que vale: a maior entre a original e as recuperações
   * @param recebido pontos que o aluno trouxe de outra turma do mesmo livro
   * @param calculada nota pelas tarefas de casa; vale enquanto o professor não digitar outra
   */
  public record Celula(
      BigDecimal valor,
      List<Tentativa> recuperacoes,
      BigDecimal melhor,
      BigDecimal recebido,
      BigDecimal calculada) {}

  public record Recuperavel(long avaliacaoId, String nome, BigDecimal maximo, BigDecimal melhor) {}

  /**
   * @param celulas na mesma ordem das avaliações
   */
  public record AlunoLancamento(
      long id,
      String codigo,
      String nome,
      @JsonUnwrapped ResultadoProva daProva,
      ResumoTarefas tarefas,
      List<Celula> celulas,
      List<Recuperavel> recuperaveis) {}

  public record Parte(String criterio, BigDecimal pontos) {}

  /**
   * @param fixos pontos que o livro já fixou; as partes somam o que falta para 100
   * @param podeMudar até a primeira nota em uma das partes
   */
  public record DivisaoVista(
      BigDecimal fixos, List<Parte> partes, boolean pendente, boolean podeMudar) {}

  /**
   * @param prova a partir de 1
   * @param temGabarito {@code null} quando o livro não tem prova
   * @param divisao {@code null} quando o livro fixa todos os pontos
   */
  public record Lancamento(
      String turmaId,
      String turma,
      String livro,
      long livroId,
      Boolean temGabarito,
      int prova,
      List<String> provas,
      BigDecimal mediaMinima,
      List<CriterioVisto> criterios,
      boolean podeLancar,
      DivisaoVista divisao,
      List<AvaliacaoVista> avaliacoes,
      List<AlunoLancamento> alunos) {}

  private final LivrosDasTurmas livros;
  private final LeituraDeTurmas turmas;
  private final Quadros quadros;
  private final Trava trava;
  private final CadastroDeAlunos alunos;
  private final Equipe equipe;
  private final Catalogo catalogo;
  private final PdfsDosLivros pdfs;

  LeituraDeNotas(
      LivrosDasTurmas livros,
      LeituraDeTurmas turmas,
      Quadros quadros,
      Trava trava,
      CadastroDeAlunos alunos,
      Equipe equipe,
      Catalogo catalogo,
      PdfsDosLivros pdfs) {
    this.livros = livros;
    this.turmas = turmas;
    this.quadros = quadros;
    this.trava = trava;
    this.alunos = alunos;
    this.equipe = equipe;
    this.catalogo = catalogo;
    this.pdfs = pdfs;
  }

  /** Em ordem alfabética, como na lista de chamada. */
  List<AlunoResumo> pessoas(Collection<Long> ids) {
    Collator alfabetica = Collator.getInstance(Locale.of("pt", "BR"));
    return alunos.achar(ids).values().stream()
        .sorted(Comparator.comparing(AlunoResumo::nome, alfabetica).thenComparing(AlunoResumo::id))
        .toList();
  }

  private Boolean temGabarito(long livroId, String prova) {
    return catalogo.provasEmUso().getOrDefault(livroId, List.of()).isEmpty()
        ? null
        : pdfs.temGabarito(livroId, prova);
  }

  private boolean podeLancar(TurmaNoLivro t, UsuarioAtual quem) {
    return t.esquemaId() != null
        && livros.alcanca(t, LANCAR, quem)
        && trava.motivo(t, quem).isEmpty();
  }

  // ── Painel ──

  /** Só os livros em andamento e os reabertos. */
  public Painel painel(UsuarioAtual quem) {
    List<TurmaNoLivro> l = trava.filtrar(livros.visiveis(VER, quem), Trava::emAberto);
    Quadro q = quadros.de(l);
    Map<Long, LeituraDeTurmas.Resumo> cartoes =
        turmas.listar(VER, quem).stream()
            .collect(Collectors.toMap(LeituraDeTurmas.Resumo::id, Function.identity()));
    Map<Long, AlunoResumo> nomes =
        alunos.achar(l.stream().flatMap(t -> t.alunos().stream()).collect(Collectors.toSet()));
    List<AlunoEmRecuperacao> recuperacao = new ArrayList<>();
    List<TurmaNoPainel> vistas = new ArrayList<>();
    for (TurmaNoLivro t : l)
      vistas.add(noPainel(t, cartoes.get(t.turmaId()), q, nomes, recuperacao));
    return new Painel(vistas, recuperacao);
  }

  private TurmaNoPainel noPainel(
      TurmaNoLivro t,
      LeituraDeTurmas.Resumo cartao,
      Quadro q,
      Map<Long, AlunoResumo> nomes,
      List<AlunoEmRecuperacao> recuperacao) {
    LocalDate hoje = Datas.hoje();
    List<String> provas = q.provas(t);
    Set<String> comecadas =
        provas.stream().filter(p -> q.comecou(t, p, hoje)).collect(Collectors.toSet());
    List<BigDecimal> medias = new ArrayList<>();
    Set<Long> emRecuperacao = new HashSet<>();
    int faltando = 0;
    Collator alfabetica = Collator.getInstance(Locale.of("pt", "BR"));
    List<AlunoResumo> daTurma =
        provas.isEmpty()
            ? List.of()
            : t.alunos().stream()
                .map(nomes::get)
                .sorted(Comparator.comparing(AlunoResumo::nome, alfabetica))
                .toList();
    for (AlunoResumo a : daTurma) {
      List<ResultadoProva> resultados = new ArrayList<>();
      for (String p : provas) {
        List<DoAluno> criterios = q.doAluno(t, a.id(), p);
        ResultadoProva r = q.julgar(t, a.id(), p, criterios);
        resultados.add(r);
        if (comecadas.contains(p) && !r.dispensada()) faltando += faltando(q, criterios, a.id());
        if (r.situacao() != SituacaoProva.RECUPERACAO) continue;
        emRecuperacao.add(a.id());
        recuperacao.add(
            new AlunoEmRecuperacao(
                a.id(),
                a.codigo(),
                a.nome(),
                t.chave(),
                t.turma(),
                provas.indexOf(p) + 1,
                p,
                r.total(),
                r.completa(),
                r.abaixo()));
      }
      BigDecimal media = Calculo.livro(resultados).media();
      if (media != null) medias.add(media);
    }
    return new TurmaNoPainel(
        t.turmaId(),
        t.turma(),
        cartao.emoji(),
        cartao.codigo(),
        t.idioma(),
        t.livro(),
        t.nivel(),
        t.professor(),
        cartao.substituto(),
        cartao.horarios(),
        t.chave(),
        Calculo.media(medias),
        emRecuperacao.size(),
        faltando,
        t.esquemaId() == null);
  }

  private static int faltando(Quadro q, List<DoAluno> criterios, long alunoId) {
    LocalDate hoje = Datas.hoje();
    return (int)
        criterios.stream()
            .filter(c -> !q.pelasTarefas(c, alunoId))
            .flatMap(c -> c.avaliacoes().stream())
            .filter(a -> a.dados().data() == null || !a.dados().data().isAfter(hoje))
            .filter(a -> q.nota(a, alunoId).isEmpty())
            .count();
  }

  // ── Um livro de uma turma ──

  public Grade grade(String chave, UsuarioAtual quem) {
    TurmaNoLivro t = livros.visivel(chave, VER, quem);
    Quadro q = quadros.de(t);
    boolean sem = t.esquemaId() == null;
    return new Grade(
        t.chave(),
        t.turma(),
        livros.da(t.turmaId()).stream()
            .map(x -> new LivroVisto(x.chave(), x.livro(), !x.passado(), x.esquemaId() == null))
            .toList(),
        t.livro(),
        t.professor(),
        q.provas(t),
        sem ? BigDecimal.ZERO : q.regras(t).mediaMinima(),
        sem,
        podeLancar(t, quem),
        sem
            ? List.of()
            : pessoas(t.alunos()).stream()
                .map(a -> {
                  List<ResultadoProva> provas = q.resultados(t, a.id());
                  return new AlunoDaGrade(
                      a.id(), a.codigo(), a.nome(), provas, Calculo.livro(provas));
                })
                .toList());
  }

  public Lancamento lancamento(String chave, int n, UsuarioAtual quem) {
    TurmaNoLivro t = livros.visivel(chave, VER, quem);
    if (t.esquemaId() == null) throw new Falha(409, "sem_avaliacao");
    Quadro q = quadros.de(t);
    String prova = prova(q, t, n);
    List<Avaliacao> avaliacoes = q.avaliacoes(t, prova);
    Map<Long, String> nomes = new HashMap<>();
    equipe.todas().forEach(p -> nomes.put(p.id(), p.nome()));
    return new Lancamento(
        t.chave(),
        t.turma(),
        t.livro(),
        t.livroId(),
        temGabarito(t.livroId(), prova),
        n,
        q.provas(t),
        q.regras(t).mediaMinima(),
        q.criterios(t, prova).stream()
            .map(c -> new CriterioVisto(c.nome(), Decimais.limpo(c.pontos()), c.minimo()))
            .toList(),
        podeLancar(t, quem),
        divisao(q, t, prova),
        avaliacoes.stream()
            .map(a ->
                new AvaliacaoVista(
                    a.id(),
                    a.criterio(),
                    a.dados().nome(),
                    a.dados().descricao(),
                    a.dados().data(),
                    Decimais.limpo(a.dados().maximo()),
                    Decimais.limpo(a.dados().peso()),
                    a.professorId() == null ? t.professor() : nomes.get(a.professorId()),
                    q.temNotas(a),
                    a.thematicId()))
            .toList(),
        pessoas(t.alunos()).stream().map(a -> linha(q, t, prova, avaliacoes, a)).toList());
  }

  static String prova(Quadro q, TurmaNoLivro t, int n) {
    List<String> provas = q.provas(t);
    if (n < 1 || n > provas.size()) throw Falha.naoEncontrado();
    return provas.get(n - 1);
  }

  private static AlunoLancamento linha(
      Quadro q, TurmaNoLivro t, String prova, List<Avaliacao> avaliacoes, AlunoResumo a) {
    List<DoAluno> criterios = q.doAluno(t, a.id(), prova);
    ResultadoProva r = q.julgar(t, a.id(), prova, criterios);
    List<Celula> celulas = new ArrayList<>();
    Set<String> vistos = new HashSet<>();
    for (Avaliacao x : avaliacoes) {
      List<Nota> nota = q.nota(x, a.id());
      DoAluno c =
          criterios.stream()
              .filter(y -> y.criterio().nome().equals(x.criterio()))
              .findFirst()
              .orElseThrow();
      // O que vale para o critério inteiro aparece uma vez só.
      boolean primeira = vistos.add(x.criterio());
      celulas.add(
          new Celula(
              nota.isEmpty() ? null : Decimais.limpo(nota.getFirst().valor()),
              nota.stream()
                  .skip(1)
                  .map(n -> new Tentativa(Decimais.limpo(n.valor()), n.data()))
                  .toList(),
              q.melhor(x, a.id()),
              c.trazido() && primeira ? c.nota().valor() : null,
              primeira && !c.trazido() ? c.calculada() : null));
    }
    return new AlunoLancamento(
        a.id(),
        a.codigo(),
        a.nome(),
        r,
        q.tarefas(t, a.id(), prova),
        celulas,
        recuperaveis(q, t, a.id(), criterios, r));
  }

  /** Só o que não foi atingido: o critério abaixo do mínimo ou, com o total baixo, qualquer um. */
  static List<Recuperavel> recuperaveis(
      Quadro q, TurmaNoLivro t, long alunoId, List<DoAluno> criterios, ResultadoProva r) {
    if (r.situacao() != SituacaoProva.RECUPERACAO) return List.of();
    boolean totalBaixo = r.completa() && r.total().compareTo(q.regras(t).mediaMinima()) < 0;
    return criterios.stream()
        .filter(c -> totalBaixo || r.abaixo().contains(c.criterio().nome()))
        .flatMap(c -> c.avaliacoes().stream())
        .filter(a -> {
          BigDecimal melhor = q.melhor(a, alunoId);
          return melhor != null && melhor.compareTo(a.dados().maximo()) < 0;
        })
        .map(a ->
            new Recuperavel(
                a.id(), a.dados().nome(), Decimais.limpo(a.dados().maximo()), q.melhor(a, alunoId)))
        .toList();
  }

  static DivisaoVista divisao(Quadro q, TurmaNoLivro t, String prova) {
    List<CriterioDaProva> todos = q.todos(t, prova);
    List<CriterioDaProva> livres = todos.stream().filter(CriterioDaProva::livre).toList();
    if (livres.isEmpty()) return null;
    Set<String> nomes = livres.stream().map(CriterioDaProva::nome).collect(Collectors.toSet());
    return new DivisaoVista(
        Decimais.limpo(
            todos.stream()
                .filter(c -> !c.livre())
                .map(CriterioDaProva::pontos)
                .reduce(BigDecimal.ZERO, BigDecimal::add)),
        livres.stream().map(c -> new Parte(c.nome(), Decimais.limpo(c.pontos()))).toList(),
        q.semDivisao(t, prova),
        q.gravadas(t, prova).stream()
            .noneMatch(a -> nomes.contains(a.criterio()) && q.temNotas(a)));
  }
}
