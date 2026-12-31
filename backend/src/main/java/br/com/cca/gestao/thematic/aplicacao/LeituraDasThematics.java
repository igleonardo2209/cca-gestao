package br.com.cca.gestao.thematic.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasDaThematic;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasDaThematic.Unidade;
import br.com.cca.gestao.calendario.aplicacao.Agenda;
import br.com.cca.gestao.calendario.aplicacao.Agendas;
import br.com.cca.gestao.champions.aplicacao.PontosAutomaticos;
import br.com.cca.gestao.champions.aplicacao.Pontuacao;
import br.com.cca.gestao.champions.aplicacao.ValoresDosPontos;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.thematic.dominio.Criterios;
import br.com.cca.gestao.thematic.dominio.Thematic;
import br.com.cca.gestao.thematic.infra.ThematicRepository;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import java.math.BigDecimal;
import java.text.Collator;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Como as Thematic Classes aparecem nas telas, e quem alcança quais. */
@Service
@Transactional(readOnly = true)
public class LeituraDasThematics {
  static final String VER = "thematic:ver";
  static final String MARCAR = "thematic:marcar";

  /**
   * @param temNota o livro desta turma dá pontos à Thematic Class
   * @param podeLancar só no dia ou depois, com a unidade escolhida e as notas do livro abertas
   */
  public record Vista(
      long id,
      LocalDate data,
      String tema,
      List<String> provas,
      long turmaId,
      String turma,
      String emoji,
      String livro,
      boolean temNota,
      int alunos,
      int comNota,
      boolean podeMudar,
      boolean podeLancar) {}

  /**
   * @param semHorario o sistema não sabe em que dias ela tem aula
   */
  public record OndeMarca(long id, String nome, String emoji, String idioma, boolean semHorario) {}

  public record Painel(
      boolean podeMarcar, List<OndeMarca> turmas, List<Vista> proximas, List<Vista> passadas) {}

  public record DaTurma(boolean podeMarcar, List<Unidade> unidades, List<Vista> lista) {}

  /**
   * @param turmaIds com aula no dia; as sem horário cadastrado entram também
   * @param jaMarcadas têm aula, mas já têm Thematic Class neste dia
   */
  public record Dia(LocalDate data, List<Long> turmaIds, List<Long> jaMarcadas) {}

  /**
   * @param valores na ordem da tela; {@code null} para quem ainda não tem nota
   */
  public record AlunoVisto(long id, String codigo, String nome, List<BigDecimal> valores) {}

  /**
   * @param cada quanto cada aluno que apresentou dá à turma
   * @param total quanto ela já ganhou aqui
   */
  public record NoChampions(int cada, int total) {}

  /**
   * @param pontos o total que o livro dá; {@code null} sem unidade escolhida
   */
  public record Folha(
      Vista thematic,
      List<Unidade> unidades,
      BigDecimal pontos,
      NoChampions champions,
      List<AlunoVisto> alunos) {}

  private final ThematicRepository thematics;
  private final TurmasEmAula turmas;
  private final LivrosDasTurmas livros;
  private final NotasDaThematic notas;
  private final Agendas agendas;
  private final CadastroDeAlunos cadastro;
  private final ValoresDosPontos valores;
  private final Pontuacao pontuacao;

  LeituraDasThematics(
      ThematicRepository thematics,
      TurmasEmAula turmas,
      LivrosDasTurmas livros,
      NotasDaThematic notas,
      Agendas agendas,
      CadastroDeAlunos cadastro,
      ValoresDosPontos valores,
      Pontuacao pontuacao) {
    this.thematics = thematics;
    this.turmas = turmas;
    this.livros = livros;
    this.notas = notas;
    this.agendas = agendas;
    this.cadastro = cadastro;
    this.valores = valores;
    this.pontuacao = pontuacao;
  }

  private static Comparator<String> alfabetica() {
    return Collator.getInstance(Locale.of("pt", "BR"))::compare;
  }

  private static Comparator<Vista> porData() {
    return Comparator.comparing(Vista::data).thenComparing(Vista::turma, alfabetica());
  }

  static boolean marca(TurmaEmAula t, UsuarioAtual quem) {
    return t.alcanca(MARCAR, Datas.hoje(), quem);
  }

  /** Fora do alcance da pessoa é o mesmo que não existir. */
  Thematic achar(long id, UsuarioAtual quem) {
    Thematic x = thematics.findById(id).orElseThrow(Falha::naoEncontrado);
    turma(x.turmaId(), quem);
    return x;
  }

  TurmaEmAula turma(long id, UsuarioAtual quem) {
    return turmas.visivel(id, VER, quem).orElseThrow(Falha::naoEncontrado);
  }

  /** O livro em que a turma estava no dia. */
  TurmaNoLivro livroEm(TurmaEmAula t, LocalDate dia) {
    return doCiclo(livros.da(t.id()), t.livroEm(dia).ciclo());
  }

  /** O livro das notas; sem nota, o do dia. */
  TurmaNoLivro livroDe(Thematic x, TurmaEmAula t) {
    return doCiclo(livros.da(t.id()), ciclo(x, t));
  }

  private static int ciclo(Thematic x, TurmaEmAula t) {
    return x.ciclo() != null ? x.ciclo() : t.livroEm(x.dados().data()).ciclo();
  }

  private static TurmaNoLivro doCiclo(List<TurmaNoLivro> l, int ciclo) {
    return l.stream().filter(t -> t.ciclo() == ciclo).findFirst().orElseThrow();
  }

  List<Unidade> unidades(TurmaNoLivro t, Long alem) {
    return notas.unidades(List.of(t), alem).get(t.chave());
  }

  private List<Vista> vistas(
      List<Thematic> l,
      Collection<TurmaEmAula> daPessoa,
      List<TurmaNoLivro> todosOsLivros,
      UsuarioAtual quem) {
    if (l.isEmpty()) return List.of();
    Map<Long, TurmaEmAula> porId =
        daPessoa.stream().collect(Collectors.toMap(TurmaEmAula::id, Function.identity()));
    Map<List<Long>, TurmaNoLivro> porCiclo =
        todosOsLivros.stream()
            .collect(
                Collectors.toMap(t -> List.of(t.turmaId(), (long) t.ciclo()), Function.identity()));
    Function<Thematic, TurmaNoLivro> livro =
        x -> porCiclo.get(List.of(x.turmaId(), (long) ciclo(x, porId.get(x.turmaId()))));
    Set<TurmaNoLivro> usados = l.stream().map(livro).collect(Collectors.toSet());
    Map<String, List<Unidade>> unidades = notas.unidades(usados, null);
    Set<String> abertos = notas.abertos(usados, quem);
    LocalDate hoje = Datas.hoje();
    return l.stream()
        .map(x -> {
          TurmaEmAula t = porId.get(x.turmaId());
          TurmaNoLivro n = livro.apply(x);
          Thematic.Dados d = x.dados();
          List<Unidade> doLivro = unidades.get(n.chave());
          List<String> provas =
              escolhidas(doLivro, d.provas()).stream().map(Unidade::prova).toList();
          boolean aberto = abertos.contains(n.chave());
          return new Vista(
              x.id(),
              d.data(),
              d.tema(),
              provas,
              t.id(),
              t.nome(),
              t.emoji(),
              n.livro(),
              !doLivro.isEmpty(),
              n.alunos().size(),
              x.notas().size(),
              // Depois da nota, mudar o dia ou a unidade mexe no boletim.
              marca(t, quem) && (!x.temNotas() || aberto),
              aberto && !provas.isEmpty() && !d.data().isAfter(hoje));
        })
        .toList();
  }

  static List<Unidade> escolhidas(List<Unidade> doLivro, Collection<String> provas) {
    return doLivro.stream().filter(u -> provas.contains(u.prova())).toList();
  }

  public Painel painel(UsuarioAtual quem) {
    LocalDate hoje = Datas.hoje();
    List<TurmaEmAula> suas = turmas.visiveis(VER, quem);
    List<Vista> l =
        vistas(
            thematics.findByTurmaIdIn(suas.stream().map(TurmaEmAula::id).toList()),
            suas,
            livros.visiveis(VER, quem),
            quem);
    List<OndeMarca> onde =
        suas.stream()
            .filter(t -> marca(t, quem))
            .map(
                t -> new OndeMarca(t.id(), t.nome(), t.emoji(), t.idioma(), t.horarios().isEmpty()))
            .sorted(Comparator.comparing(OndeMarca::nome, alfabetica()))
            .toList();
    return new Painel(
        !onde.isEmpty(),
        onde,
        l.stream()
            .filter(x -> !x.data().isBefore(hoje) && x.comNota() == 0)
            .sorted(porData())
            .toList(),
        l.stream()
            .filter(x -> x.data().isBefore(hoje) || x.comNota() > 0)
            .sorted(porData().reversed())
            .toList());
  }

  public DaTurma daTurma(long id, UsuarioAtual quem) {
    TurmaEmAula t = turma(id, quem);
    List<TurmaNoLivro> dela = livros.da(id);
    return new DaTurma(
        marca(t, quem),
        unidades(dela.getLast(), null),
        vistas(thematics.findByTurmaIdIn(List.of(id)), List.of(t), dela, quem).stream()
            .sorted(porData().reversed())
            .toList());
  }

  public Dia dia(LocalDate data, UsuarioAtual quem) {
    Agenda agenda = agendas.entre(data, data);
    List<Long> comAula =
        agenda.letivo(data)
            ? turmas.visiveis(VER, quem).stream()
                .filter(t -> marca(t, quem) && !agenda.semAula(t.id(), data))
                .filter(t -> t.horarios().isEmpty() || !t.aulasEm(data).isEmpty())
                .map(TurmaEmAula::id)
                .toList()
            : List.of();
    Set<Long> ja =
        comAula.isEmpty()
            ? Set.of()
            : thematics
                .findByTurmaIdInAndDataBetweenOrderByDataAscIdAsc(comAula, data, data)
                .stream()
                .map(Thematic::turmaId)
                .collect(Collectors.toSet());
    return new Dia(
        data,
        comAula.stream().filter(t -> !ja.contains(t)).toList(),
        comAula.stream().filter(ja::contains).toList());
  }

  public Folha folha(long id, UsuarioAtual quem) {
    Thematic x = achar(id, quem);
    TurmaEmAula t = turma(x.turmaId(), quem);
    List<TurmaNoLivro> dela = livros.da(t.id());
    Vista vista = vistas(List.of(x), List.of(t), dela, quem).getFirst();
    TurmaNoLivro livro = doCiclo(dela, ciclo(x, t));
    List<Unidade> unidades = unidades(livro, id);
    Map<Long, Criterios> dadas = x.notas();
    int cada = x.pontos() == null ? valorDaApresentacao() : x.pontos();
    return new Folha(
        vista,
        unidades,
        escolhidas(unidades, vista.provas()).stream().findFirst().map(Unidade::pontos).orElse(null),
        new NoChampions(cada, pontuacao.daFonte(PontosAutomaticos.Fonte.THEMATIC, id)),
        cadastro.achar(livro.alunos()).values().stream()
            .sorted(
                Comparator.comparing(AlunoResumo::nome, alfabetica())
                    .thenComparing(AlunoResumo::id))
            .map(a ->
                new AlunoVisto(
                    a.id(),
                    a.codigo(),
                    a.nome(),
                    dadas.containsKey(a.id()) ? dadas.get(a.id()).lista() : null))
            .toList());
  }

  int valorDaApresentacao() {
    return valores.de(ValoresDosPontos.Origem.THEMATIC);
  }
}
