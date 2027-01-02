package br.com.cca.gestao.turmas.aplicacao;

import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.LivroResumo;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Horario;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro.NoLivro;
import br.com.cca.gestao.turmas.dominio.Turma;
import br.com.cca.gestao.turmas.dominio.Vinculo;
import br.com.cca.gestao.turmas.infra.TurmaRepository;
import br.com.cca.gestao.turmas.infra.VinculoRepository;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Porta das turmas para as notas e o fechamento: a turma em cada livro que fez. */
@Service
@Transactional(readOnly = true)
public class LivrosDasTurmas {
  private static final Pattern CHAVE = Pattern.compile("(\\d{1,15})(?:-(\\d{1,4}))?");
  private static final Set<Vinculo.Saida> LEVA_AS_NOTAS =
      Set.of(Vinculo.Saida.TRANSFERENCIA, Vinculo.Saida.RETIRADA);

  /** Uma turma de onde o aluno saiu no meio do livro. */
  public record Origem(long turmaId, int ciclo, long livroId, LocalDate inicio) {}

  private final TurmaRepository turmas;
  private final VinculoRepository vinculos;
  private final LeituraDeTurmas leitura;
  private final Catalogo catalogo;

  LivrosDasTurmas(
      TurmaRepository turmas,
      VinculoRepository vinculos,
      LeituraDeTurmas leitura,
      Catalogo catalogo) {
    this.turmas = turmas;
    this.vinculos = vinculos;
    this.leitura = leitura;
    this.catalogo = catalogo;
  }

  /** Todos os livros das turmas que a pessoa alcança, do primeiro ao atual em cada uma. */
  public List<TurmaNoLivro> visiveis(String permissao, UsuarioAtual quem) {
    return montar(
        turmas.findAllByOrderById().stream().filter(leitura.alcance(permissao, quem)).toList());
  }

  /** Fora do alcance da pessoa é o mesmo que não existir. */
  public TurmaNoLivro visivel(String chave, String permissao, UsuarioAtual quem) {
    Matcher m = CHAVE.matcher(chave);
    if (!m.matches()) throw Falha.naoEncontrado();
    long id = Long.parseLong(m.group(1));
    return turmas.findById(id).filter(leitura.alcance(permissao, quem)).map(this::daTurma).stream()
        .flatMap(List::stream)
        .filter(l -> l.chave().equals(chave))
        .findFirst()
        .orElseThrow(Falha::naoEncontrado);
  }

  /** Os livros de uma turma. Quem chama já conferiu o alcance. */
  public List<TurmaNoLivro> da(long turmaId) {
    return daTurma(turmas.findById(turmaId).orElseThrow());
  }

  /** Quem chama já conferiu o alcance. */
  public List<TurmaNoLivro> das(Collection<Long> turmaIds) {
    return turmaIds.isEmpty() ? List.of() : montar(turmas.findByIdInOrderById(turmaIds));
  }

  /** Os livros das turmas por onde o aluno passou, inclusive os que ele não fez nelas. */
  public List<TurmaNoLivro> porOndePassou(long alunoId) {
    List<Long> ids =
        vinculos.findByAlunoIdInOrderById(List.of(alunoId)).stream()
            .map(Vinculo::turmaId)
            .distinct()
            .toList();
    return ids.isEmpty() ? List.of() : montar(turmas.findByIdInOrderById(ids));
  }

  /**
   * Onde o aluno estuda hoje.
   *
   * @param desde entrada na turma
   */
  public record Matriculado(
      String idioma,
      String livro,
      String nivel,
      String turma,
      List<Horario> horarios,
      LocalDate desde) {}

  public List<Matriculado> ondeEstuda(long alunoId) {
    Map<Long, LivroResumo> livros = catalogo.livros();
    return vinculos.findByAlunoIdAndFimIsNullOrderById(alunoId).stream()
        .flatMap(v ->
            turmas.findById(v.turmaId()).filter(Turma::ativa).stream()
                .map(t -> {
                  LivroResumo l = livros.get(t.atual().livroId());
                  return new Matriculado(
                      l.idioma(), l.nome(), l.nivel(), t.nome(), t.horarios(), v.inicio());
                }))
        .toList();
  }

  public boolean alcanca(TurmaNoLivro l, String permissao, UsuarioAtual quem) {
    return quem.pode(permissao)
        && leitura.alcance(permissao, quem).test(turmas.findById(l.turmaId()).orElseThrow());
  }

  /** Titular deste livro, ou quem dá a aula hoje. */
  public boolean daAula(TurmaNoLivro l, long colaboradorId) {
    return l.professorId() == colaboradorId
        || leitura.deQuemDaAula(colaboradorId).test(turmas.findById(l.turmaId()).orElseThrow());
  }

  /** De onde cada aluno veio, da turma mais recente para a mais antiga. */
  public Map<Long, List<Origem>> origens(Collection<Long> alunos) {
    List<Vinculo> l =
        vinculos.findByAlunoIdInOrderById(alunos).stream()
            .filter(v -> v.saida() != null && LEVA_AS_NOTAS.contains(v.saida()))
            .toList();
    if (l.isEmpty()) return Map.of();
    Map<Long, Turma> porId =
        turmas.findByIdInOrderById(l.stream().map(Vinculo::turmaId).distinct().toList()).stream()
            .collect(Collectors.toMap(Turma::id, Function.identity()));
    Comparator<Origem> recente =
        Comparator.comparing(Origem::inicio).thenComparing(Origem::turmaId).reversed();
    return l.stream()
        .collect(
            Collectors.groupingBy(
                Vinculo::alunoId,
                Collectors.collectingAndThen(
                    Collectors.mapping(
                        v -> {
                          int n = v.ultimoCiclo();
                          return new Origem(
                              v.turmaId(),
                              n,
                              porId.get(v.turmaId()).ciclo(n).livroId(),
                              v.inicio());
                        },
                        Collectors.toList()),
                    x -> x.stream().sorted(recente).toList())));
  }

  private List<TurmaNoLivro> daTurma(Turma t) {
    return montar(List.of(t));
  }

  private List<TurmaNoLivro> montar(List<Turma> l) {
    Map<Long, LivroResumo> livros = catalogo.livros();
    Map<Long, String> nomes = leitura.nomesDaEquipe();
    Map<Long, List<Vinculo>> passagens =
        vinculos.findByTurmaIdInOrderById(l.stream().map(Turma::id).toList()).stream()
            .collect(Collectors.groupingBy(Vinculo::turmaId));
    return l.stream()
        .flatMap(t ->
            IntStream.rangeClosed(1, t.numeroDoCiclo())
                .mapToObj(
                    n -> livro(t, n, livros, nomes, passagens.getOrDefault(t.id(), List.of()))))
        .toList();
  }

  private static TurmaNoLivro livro(
      Turma t, int n, Map<Long, LivroResumo> livros, Map<Long, String> nomes, List<Vinculo> l) {
    Turma.Ciclo c = t.ciclo(n);
    LivroResumo livro = livros.get(c.livroId());
    boolean passado = n < t.numeroDoCiclo();
    Long proximoId = livro.proximoId();
    if (passado && t.ciclo(n + 1).livroId() != livro.id()) proximoId = t.ciclo(n + 1).livroId();
    List<NoLivro> dentro = new ArrayList<>();
    for (Vinculo v : l) {
      Integer desde = v.desdePorCiclo().get(n);
      if (desde != null) dentro.add(noLivro(v, n, desde, c));
    }
    return new TurmaNoLivro(
        t.id(),
        n,
        t.chave(n),
        t.nome(),
        t.dados().ano(),
        t.idiomaId(),
        livro.idioma(),
        livro.id(),
        livro.nome(),
        livro.nivel(),
        proximoId,
        proximoId == null ? null : livros.get(proximoId).nome(),
        c.professorId(),
        nomes.get(c.professorId()),
        c.esquemaId(),
        t.ativa() && !passado,
        passado,
        dentro);
  }

  /** Quem seguiu com a turma, foi reprovado ou estava no encerramento terminou o livro. */
  private static NoLivro noLivro(Vinculo v, int n, int desde, Turma.Ciclo c) {
    boolean seguiu = v.ultimoCiclo() > n;
    boolean terminou =
        seguiu || v.saida() == Vinculo.Saida.REPROVACAO || v.saida() == Vinculo.Saida.ENCERRAMENTO;
    return new NoLivro(
        v.alunoId(),
        v.inicio().isAfter(c.inicio()) ? v.inicio() : c.inicio(),
        terminou && c.fim() != null ? c.fim() : v.fim(),
        terminou,
        !seguiu && v.saida() == Vinculo.Saida.TRANSFERENCIA,
        seguiu || v.saida() == null ? null : v.saida().name(),
        desde);
  }
}
