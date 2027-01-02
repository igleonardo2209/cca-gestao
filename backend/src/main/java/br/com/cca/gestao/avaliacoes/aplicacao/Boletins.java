package br.com.cca.gestao.avaliacoes.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.avaliacoes.aplicacao.Quadro.DoAluno;
import br.com.cca.gestao.avaliacoes.dominio.Calculo;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoLivro;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoProva;
import br.com.cca.gestao.avaliacoes.dominio.Fechamento.Resultado;
import br.com.cca.gestao.avaliacoes.dominio.Observacao;
import br.com.cca.gestao.avaliacoes.infra.Notas;
import br.com.cca.gestao.avaliacoes.infra.ObservacaoRepository;
import br.com.cca.gestao.avaliacoes.infra.Resultados;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.CriterioDaProva;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Decimais;
import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import br.com.cca.gestao.configuracao.aplicacao.Papel;
import br.com.cca.gestao.frequencia.aplicacao.Totais;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** O boletim de um aluno em um livro, com as observações da escola. */
@Service
@Transactional
public class Boletins {
  private static final String OBSERVAR = "boletim:observar";

  /**
   * @param ate quanto o critério vale nesta prova; {@code null} quando o livro usa o mesmo valor em
   *     todas, ou quando o critério ficou fora dela
   * @param recuperacao a nota que vale é a de uma recuperação
   */
  public record NotaVista(
      BigDecimal ate, BigDecimal valor, boolean completa, boolean recuperacao) {}

  /**
   * @param pontos {@code null} quando cada prova tem o próprio valor
   */
  public record LinhaDoCriterio(String nome, BigDecimal pontos, List<NotaVista> notas) {}

  public record ObservacaoVista(
      long id, String texto, String por, Instant em, boolean podeRemover) {}

  /**
   * @param tentativa 0 é a nota original; as outras, recuperações
   */
  public record AlteracaoVista(
      String prova,
      String avaliacao,
      int tentativa,
      BigDecimal de,
      BigDecimal para,
      String por,
      Instant em) {}

  /**
   * @param turmaId turma e livro, como na chave
   * @param resultado só depois de a direção confirmar o fechamento
   * @param alteracoes {@code null} para quem não acompanha a escola toda
   */
  public record Boletim(
      AlunoResumo aluno,
      String turmaId,
      String turma,
      String idioma,
      String livro,
      String nivel,
      String professor,
      int ano,
      BigDecimal mediaMinima,
      List<String> provas,
      List<LinhaDoCriterio> criterios,
      List<ResultadoProva> resultados,
      @JsonUnwrapped ResultadoLivro doLivro,
      Resultado resultado,
      Totais frequencia,
      List<ObservacaoVista> observacoes,
      boolean podeObservar,
      List<AlteracaoVista> alteracoes,
      Papel escola) {}

  private final LivrosDasTurmas livros;
  private final Quadros quadros;
  private final Trava trava;
  private final Notas notas;
  private final Resultados resultados;
  private final ObservacaoRepository observacoes;
  private final CadastroDeAlunos alunos;
  private final Configuracoes configuracoes;

  Boletins(
      LivrosDasTurmas livros,
      Quadros quadros,
      Trava trava,
      Notas notas,
      Resultados resultados,
      ObservacaoRepository observacoes,
      CadastroDeAlunos alunos,
      Configuracoes configuracoes) {
    this.livros = livros;
    this.quadros = quadros;
    this.trava = trava;
    this.notas = notas;
    this.resultados = resultados;
    this.observacoes = observacoes;
    this.alunos = alunos;
    this.configuracoes = configuracoes;
  }

  @Transactional(readOnly = true)
  public Boletim ver(String chave, long alunoId, UsuarioAtual quem) {
    return montar(achar(chave, alunoId, LeituraDeNotas.VER, quem), alunoId, quem);
  }

  public Boletim observar(String chave, long alunoId, String texto, UsuarioAtual quem) {
    TurmaNoLivro t = paraObservar(chave, alunoId, quem);
    String limpo = texto.strip();
    Falha.exigir(!limpo.isEmpty());
    observacoes.saveAndFlush(
        new Observacao(t.turmaId(), t.ciclo(), alunoId, limpo, quem.colaboradorId(), quem.nome()));
    return montar(t, alunoId, quem);
  }

  /** Cada um tira as próprias; quem acompanha a escola toda, qualquer uma. */
  public Boletim retirar(String chave, long alunoId, long id, UsuarioAtual quem) {
    TurmaNoLivro t = paraObservar(chave, alunoId, quem);
    Observacao o =
        observacoes
            .findByTurmaIdAndCicloAndAlunoIdOrderById(t.turmaId(), t.ciclo(), alunoId)
            .stream()
            .filter(x -> x.id() == id)
            .findFirst()
            .orElseThrow(Falha::naoEncontrado);
    if (!retira(o, quem)) throw new Falha(403, "sem_permissao");
    observacoes.delete(o);
    observacoes.flush();
    return montar(t, alunoId, quem);
  }

  private TurmaNoLivro paraObservar(String chave, long alunoId, UsuarioAtual quem) {
    TurmaNoLivro t = achar(chave, alunoId, OBSERVAR, quem);
    if (!emAberto(t)) throw new Falha(409, "turma_encerrada");
    return t;
  }

  private TurmaNoLivro achar(String chave, long alunoId, String permissao, UsuarioAtual quem) {
    TurmaNoLivro t = livros.visivel(chave, permissao, quem);
    if (!t.teve(alunoId)) throw Falha.naoEncontrado();
    return t;
  }

  private boolean emAberto(TurmaNoLivro t) {
    return Trava.emAberto(t, trava.fechamento(t.turmaId(), t.ciclo()));
  }

  private static boolean todas(UsuarioAtual quem) {
    return quem.permissoes().get(OBSERVAR) == Alcance.TODOS;
  }

  private static boolean retira(Observacao o, UsuarioAtual quem) {
    return todas(quem) || o.porId() == quem.colaboradorId();
  }

  private Boletim montar(TurmaNoLivro t, long alunoId, UsuarioAtual quem) {
    if (t.esquemaId() == null) throw new Falha(409, "sem_avaliacao");
    boolean observa = livros.alcanca(t, OBSERVAR, quem) && emAberto(t);
    return montar(
        t,
        alunoId,
        lerComum(List.of(t), alunoId),
        observa,
        o -> observa && retira(o, quem),
        todas(quem));
  }

  /** Sem o que é só da tela. Quem chama já conferiu a permissão e que os livros têm avaliação. */
  List<Boletim> paraImprimir(List<TurmaNoLivro> l, long alunoId) {
    if (l.isEmpty()) return List.of();
    Comum c = lerComum(l, alunoId);
    return l.stream().map(t -> montar(t, alunoId, c, false, o -> false, false)).toList();
  }

  /** O que serve para todos os boletins do aluno, lido uma vez só. */
  private record Comum(
      Quadro quadro, AlunoResumo aluno, List<Resultados.DoAluno> resultados, Papel escola) {}

  private Comum lerComum(List<TurmaNoLivro> l, long alunoId) {
    return new Comum(
        quadros.de(l),
        alunos.achar(List.of(alunoId)).get(alunoId),
        resultados.de(alunoId),
        configuracoes.papel(Configuracoes.Uso.BOLETINS));
  }

  private Boletim montar(
      TurmaNoLivro t,
      long alunoId,
      Comum c,
      boolean observa,
      Predicate<Observacao> podeRetirar,
      boolean comAlteracoes) {
    Quadro q = c.quadro;
    List<String> provas = q.provas(t);
    List<List<DoAluno>> colunas = provas.stream().map(p -> q.doAluno(t, alunoId, p)).toList();
    List<ResultadoProva> porProva =
        IntStream.range(0, provas.size())
            .mapToObj(i -> q.julgar(t, alunoId, provas.get(i), colunas.get(i)))
            .toList();
    Optional<Resultados.DoAluno> fim =
        c.resultados.stream()
            .filter(r -> r.turmaId() == t.turmaId() && r.ciclo() == t.ciclo())
            .findFirst();
    return new Boletim(
        c.aluno,
        t.chave(),
        t.turma(),
        t.idioma(),
        t.livro(),
        t.nivel(),
        t.professor(),
        fim.map(Resultados.DoAluno::ano).orElseGet(() -> ano(t, alunoId)),
        q.regras(t).mediaMinima(),
        provas,
        linhas(q, t, alunoId, colunas),
        porProva,
        Calculo.livro(porProva),
        fim.map(Resultados.DoAluno::resultado).orElse(null),
        q.frequencia(t, alunoId),
        observacoes
            .findByTurmaIdAndCicloAndAlunoIdOrderById(t.turmaId(), t.ciclo(), alunoId)
            .stream()
            .map(o -> new ObservacaoVista(o.id(), o.texto(), o.por(), o.em(), podeRetirar.test(o)))
            .toList(),
        observa,
        comAlteracoes ? alteracoes(alunoId, colunas) : null,
        c.escola);
  }

  /** Quem saiu no meio do livro fica no ano em que saiu. */
  private static int ano(TurmaNoLivro t, long alunoId) {
    LocalDate fim = t.passagem(alunoId).fim();
    return fim != null ? fim.getYear() : Math.max(t.ano(), Datas.hoje().getYear());
  }

  private static List<LinhaDoCriterio> linhas(
      Quadro q, TurmaNoLivro t, long alunoId, List<List<DoAluno>> colunas) {
    boolean cada = q.regras(t).porProva();
    List<List<CriterioDaProva>> valores = q.provas(t).stream().map(p -> q.todos(t, p)).toList();
    return IntStream.range(0, valores.getFirst().size())
        .mapToObj(i -> {
          CriterioDaProva c = valores.getFirst().get(i);
          return new LinhaDoCriterio(
              c.nome(),
              cada ? null : c.pontos(),
              IntStream.range(0, valores.size())
                  .mapToObj(p -> {
                    BigDecimal vale = valores.get(p).get(i).pontos();
                    boolean fora = vale == null || vale.signum() == 0;
                    return nota(
                        q,
                        alunoId,
                        cada && !fora ? Decimais.limpo(vale) : null,
                        colunas.get(p).stream()
                            .filter(d -> d.criterio().nome().equals(c.nome()))
                            .findFirst()
                            .orElse(null));
                  })
                  .toList());
        })
        .toList();
  }

  /**
   * @param d {@code null} quando o critério não entra na prova
   */
  private static NotaVista nota(Quadro q, long alunoId, BigDecimal ate, DoAluno d) {
    if (d == null) return new NotaVista(ate, null, true, false);
    boolean recuperou =
        d.avaliacoes().stream()
            .filter(a -> !q.nota(a, alunoId).isEmpty())
            .anyMatch(
                a -> q.melhor(a, alunoId).compareTo(q.nota(a, alunoId).getFirst().valor()) > 0);
    return new NotaVista(ate, d.nota().valor(), d.nota().completa(), recuperou);
  }

  /** Só das avaliações que aparecem neste boletim. */
  private List<AlteracaoVista> alteracoes(long alunoId, List<List<DoAluno>> colunas) {
    Set<Long> usadas =
        colunas.stream()
            .flatMap(List::stream)
            .flatMap(c -> c.avaliacoes().stream())
            .map(Quadro.Avaliacao::id)
            .filter(Objects::nonNull)
            .collect(Collectors.toSet());
    return notas.alteracoes(alunoId).stream()
        .filter(a -> usadas.contains(a.avaliacaoId()))
        .map(a ->
            new AlteracaoVista(
                a.prova(),
                a.avaliacao(),
                a.tentativa(),
                Decimais.limpo(a.de()),
                Decimais.limpo(a.para()),
                a.por(),
                a.em()))
        .toList();
  }
}
