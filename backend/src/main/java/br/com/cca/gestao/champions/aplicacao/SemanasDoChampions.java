package br.com.cca.gestao.champions.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.champions.aplicacao.FormasDePontuar.Forma;
import br.com.cca.gestao.champions.aplicacao.Pontuacao.Lancado;
import br.com.cca.gestao.champions.aplicacao.ValoresDosPontos.Origem;
import br.com.cca.gestao.champions.dominio.PontoChampions;
import br.com.cca.gestao.champions.infra.PontoChampionsRepository;
import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** A semana de cada turma e o lançamento à mão. */
@Service
@Transactional
public class SemanasDoChampions {
  private static final int MAX_QUANTIDADE = 999;
  private static final int ULTIMO_DIA = 6;

  /**
   * @param alunoIds com nomes, a quantidade é o número deles
   */
  public record Enviado(long criterioId, int quantidade, List<Long> alunoIds) {}

  public record Aluno(long id, String nome) {}

  /**
   * @param pontos quanto cada um vale nesta semana
   */
  public record Item(long criterioId, int quantidade, List<Long> alunoIds, int pontos) {}

  /**
   * @param pontos já é o total
   */
  public record Automatico(long criterioId, int quantidade, int pontos) {}

  /**
   * @param automaticos as formas que nesta turma pontuam sozinhas; as outras são lançadas à mão
   */
  public record DaTurma(
      long id,
      String nome,
      String emoji,
      String professor,
      List<Aluno> alunos,
      List<Item> itens,
      List<Automatico> automaticos) {}

  /**
   * @param semana a segunda-feira
   * @param placar do trimestre de hoje
   */
  public record Semana(
      LocalDate semana, List<Forma> criterios, List<DaTurma> turmas, Pontuacao.Placar placar) {}

  private final Pontuacao pontuacao;
  private final PontoChampionsRepository pontos;
  private final FormasDePontuar formas;
  private final List<PontosAutomaticos> automaticos;
  private final TurmasEmAula turmas;
  private final CadastroDeAlunos cadastro;
  private final Auditoria auditoria;
  private final Fila fila;

  SemanasDoChampions(
      Pontuacao pontuacao,
      PontoChampionsRepository pontos,
      FormasDePontuar formas,
      List<PontosAutomaticos> automaticos,
      TurmasEmAula turmas,
      CadastroDeAlunos cadastro,
      Auditoria auditoria,
      Fila fila) {
    this.pontuacao = pontuacao;
    this.pontos = pontos;
    this.formas = formas;
    this.automaticos = automaticos;
    this.turmas = turmas;
    this.cadastro = cadastro;
    this.auditoria = auditoria;
    this.fila = fila;
  }

  /**
   * @param dia qualquer um da semana, até hoje
   */
  @Transactional(readOnly = true)
  public Semana ver(LocalDate dia, UsuarioAtual quem) {
    LocalDate semana = segunda(dia);
    List<Forma> todas = formas.listar();
    return new Semana(semana, todas, daSemana(semana, todas, quem), pontuacao.doTrimestre());
  }

  private static LocalDate segunda(LocalDate dia) {
    Falha.exigir(!dia.isAfter(Datas.hoje()));
    return Pontuacao.segundaDe(dia);
  }

  private List<DaTurma> daSemana(LocalDate semana, List<Forma> todas, UsuarioAtual quem) {
    List<TurmaEmAula> suas =
        turmas.visiveis("turmas:ver", quem).stream().filter(TurmaEmAula::ativa).toList();
    Map<Long, List<PontoChampions>> aMao =
        pontos.findBySemanaOrderById(semana).stream()
            .collect(Collectors.groupingBy(PontoChampions::turmaId));
    Map<Long, List<Lancado>> sozinhos =
        pontuacao.todos().stream()
            .filter(p -> p.fonte() != null && p.semana().equals(semana))
            .collect(Collectors.groupingBy(Lancado::turmaId));
    Map<PontosAutomaticos.Fonte, Set<Long>> pontuam =
        automaticos.stream()
            .collect(
                Collectors.toMap(
                    PontosAutomaticos::fonte, a -> a.turmas(suas, semana.plusDays(ULTIMO_DIA))));
    Map<Long, Set<Long>> listas =
        suas.stream()
            .collect(
                Collectors.toMap(
                    TurmaEmAula::id, t -> daLista(t, aMao.getOrDefault(t.id(), List.of()))));
    Map<Long, AlunoResumo> nomes =
        cadastro.achar(listas.values().stream().flatMap(Set::stream).distinct().toList());
    Map<Long, String> professores = pontuacao.professores();
    return suas.stream()
        .map(t -> {
          List<Lancado> daqui = sozinhos.getOrDefault(t.id(), List.of());
          return new DaTurma(
              t.id(),
              t.nome(),
              t.emoji(),
              Pontuacao.professor(t, professores),
              listas.get(t.id()).stream()
                  .map(id -> new Aluno(id, nomes.get(id).nome()))
                  .sorted(
                      Comparator.comparing(Aluno::nome, Pontuacao.alfabetica())
                          .thenComparing(Aluno::id))
                  .toList(),
              aMao.getOrDefault(t.id(), List.of()).stream()
                  .map(p ->
                      new Item(
                          p.criterioId(),
                          p.quantidade(),
                          p.alunoIds().stream().sorted().toList(),
                          p.pontos()))
                  .toList(),
              todas.stream().flatMap(f -> automatico(f, t, daqui, pontuam)).toList());
        })
        .sorted(Comparator.comparing(DaTurma::nome, Pontuacao.alfabetica()))
        .toList();
  }

  /** Quem pontuou e depois saiu da turma continua marcado naquela semana. */
  private static Set<Long> daLista(TurmaEmAula t, List<PontoChampions> aMao) {
    Set<Long> l = new HashSet<>();
    t.passagens().stream().filter(p -> p.fim() == null).forEach(p -> l.add(p.alunoId()));
    aMao.forEach(p -> l.addAll(p.alunoIds()));
    return l;
  }

  private static Stream<Automatico> automatico(
      Forma f,
      TurmaEmAula t,
      List<Lancado> daTurma,
      Map<PontosAutomaticos.Fonte, Set<Long>> pontuam) {
    if (f.origem() == null) return Stream.of();
    var fonte =
        f.origem().equals(Origem.THEMATIC.name())
            ? PontosAutomaticos.Fonte.THEMATIC
            : PontosAutomaticos.Fonte.CLUBE;
    List<Lancado> l = daTurma.stream().filter(p -> p.criterioId() == f.id()).toList();
    if (l.isEmpty() && !pontuam.get(fonte).contains(t.id())) return Stream.of();
    return Stream.of(
        new Automatico(
            f.id(),
            l.stream().mapToInt(Lancado::quantidade).sum(),
            l.stream().mapToInt(Lancado::total).sum()));
  }

  /** Lançar de novo corrige, não soma outra vez. O que não foi enviado fica como está. */
  public void lancar(LocalDate dia, long turmaId, List<Enviado> itens, UsuarioAtual quem) {
    fila.entrar();
    LocalDate semana = segunda(dia);
    List<Forma> todas = formas.listar();
    DaTurma turma =
        daSemana(semana, todas, quem).stream()
            .filter(t -> t.id() == turmaId)
            .findFirst()
            .orElseThrow(Falha::naoEncontrado);
    Falha.exigir(itens.stream().map(Enviado::criterioId).distinct().count() == itens.size());
    Map<Long, PontoChampions> atuais =
        pontos.findBySemanaOrderById(semana).stream()
            .filter(p -> p.turmaId() == turmaId)
            .collect(Collectors.toMap(PontoChampions::criterioId, p -> p));
    for (Enviado i : itens) {
      Forma forma =
          todas.stream()
              .filter(f -> f.id() == i.criterioId)
              .findFirst()
              .orElseThrow(Falha::invalido);
      gravar(turma, semana, forma, i, atuais.get(i.criterioId), quem);
    }
  }

  private void gravar(
      DaTurma turma,
      LocalDate semana,
      Forma forma,
      Enviado i,
      PontoChampions atual,
      UsuarioAtual quem) {
    Set<Long> alunos = new HashSet<>(i.alunoIds);
    Falha.exigir(
        turma.alunos.stream().map(Aluno::id).collect(Collectors.toSet()).containsAll(alunos));
    int quantidade = alunos.isEmpty() ? i.quantidade : alunos.size();
    Falha.exigir(quantidade >= 0 && quantidade <= MAX_QUANTIDADE);
    // À mão, só turma sem aluno cadastrado, ou para diminuir o que foi lançado antes da lista
    // existir.
    boolean automatico = turma.automaticos.stream().anyMatch(a -> a.criterioId == forma.id());
    if (automatico
        && !turma.alunos.isEmpty()
        && quantidade > (atual == null ? 0 : atual.quantidade()))
      throw FormasDePontuar.vemSozinho(forma.origem());
    Set<Long> antes = atual == null ? Set.of() : atual.alunoIds();
    if (quantidade == 0) {
      if (atual == null) return;
      registrar(turma, semana, forma, atual.id(), antes, Set.of());
      pontos.delete(atual);
      pontos.flush();
      return;
    }
    if (atual != null && atual.quantidade() == quantidade && antes.equals(alunos)) return;
    PontoChampions p =
        atual == null ? new PontoChampions(turma.id, semana, forma.id(), forma.pontos()) : atual;
    p.lancar(quantidade, alunos, quem.nome());
    registrar(turma, semana, forma, pontos.saveAndFlush(p).id(), antes, alunos);
  }

  /** Quem ganhou e quem perdeu o ponto, cada um na própria ficha da auditoria. */
  private void registrar(
      DaTurma turma, LocalDate semana, Forma forma, long id, Set<Long> antes, Set<Long> depois) {
    anotar(Auditoria.Acao.CRIOU, turma, semana, forma, id, depois, antes);
    anotar(Auditoria.Acao.EXCLUIU, turma, semana, forma, id, antes, depois);
  }

  private void anotar(
      Auditoria.Acao acao,
      DaTurma turma,
      LocalDate semana,
      Forma forma,
      long id,
      Set<Long> estes,
      Set<Long> menos) {
    for (long aluno : estes)
      if (!menos.contains(aluno))
        auditoria.registrar(
            acao,
            new Auditavel.Registro(
                "champions",
                "ponto_do_aluno",
                "" + id,
                "alunos",
                aluno,
                turma.nome + " · " + semana + " · " + forma.nome(),
                "/champions"),
            List.of());
  }
}
