package br.com.cca.gestao.champions.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.champions.aplicacao.PontosAutomaticos.Fonte;
import br.com.cca.gestao.champions.aplicacao.ValoresDosPontos.Origem;
import br.com.cca.gestao.champions.dominio.CriterioChampions;
import br.com.cca.gestao.champions.dominio.PontoChampions;
import br.com.cca.gestao.champions.infra.CriterioChampionsRepository;
import br.com.cca.gestao.champions.infra.PontoChampionsRepository;
import br.com.cca.gestao.compartilhado.privacidade.Anonimizacao;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Texto;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.equipe.aplicacao.Pessoa;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import java.text.Collator;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Todos os pontos, os lançados à mão e os que vêm sozinhos, e a classificação que sai deles. */
@Service
@Transactional(readOnly = true)
public class Pontuacao {
  /**
   * @param semana a segunda-feira
   * @param data dia do encontro ou da Thematic Class; no lançado à mão, a segunda-feira
   * @param fonte {@code null} no lançado à mão, assim como {@code fonteId}
   * @param alunoIds vazio quando só se sabe quantos foram
   */
  record Lancado(
      long turmaId,
      LocalDate semana,
      LocalDate data,
      long criterioId,
      Fonte fonte,
      Long fonteId,
      String tema,
      List<Long> alunoIds,
      int quantidade,
      int cada,
      String por) {
    int total() {
      return quantidade * cada;
    }
  }

  /**
   * @param semana pontos da última semana com lançamento no período
   * @param posicao empate divide a mesma posição
   */
  public record TurmaNoPlacar(
      long id, String nome, String emoji, String professor, int pontos, int semana, int posicao) {}

  /** Só os dois primeiros nomes: a classificação passa na TV da recepção. */
  public record PessoaNoPlacar(String nome, String turma, String emoji, int pontos) {}

  /**
   * @param ate última semana com pontos no período
   */
  public record Placar(LocalDate ate, List<TurmaNoPlacar> turmas, List<PessoaNoPlacar> pessoas) {}

  /** O que a classificação de qualquer período precisa, lido uma vez só. */
  private record Base(
      List<TurmaEmAula> turmas,
      List<Lancado> pontos,
      Map<Long, String> professores,
      Map<Long, AlunoResumo> alunos) {}

  /** Quem já foi lançado à mão em uma semana e ainda pode aparecer na nota. */
  private static final class JaLancados {
    final Set<Long> alunos;
    int semNome;

    JaLancados(PontoChampions p) {
      alunos = new HashSet<>(p.alunoIds());
      semNome = alunos.isEmpty() ? p.quantidade() : 0;
    }

    boolean tirar(long aluno) {
      return alunos.remove(aluno) || semNome-- > 0;
    }
  }

  private static final String GERAL = "geral";
  static final List<String> PERIODOS = List.of("1", "2", "3", "4", GERAL);

  private final PontoChampionsRepository lancados;
  private final CriterioChampionsRepository criterios;
  private final List<PontosAutomaticos> automaticos;
  private final TurmasEmAula turmas;
  private final CadastroDeAlunos cadastro;
  private final Equipe equipe;

  Pontuacao(
      PontoChampionsRepository lancados,
      CriterioChampionsRepository criterios,
      List<PontosAutomaticos> automaticos,
      TurmasEmAula turmas,
      CadastroDeAlunos cadastro,
      Equipe equipe) {
    this.lancados = lancados;
    this.criterios = criterios;
    this.automaticos = automaticos;
    this.turmas = turmas;
    this.cadastro = cadastro;
    this.equipe = equipe;
  }

  static LocalDate segundaDe(LocalDate dia) {
    return dia.minusDays(dia.getDayOfWeek().getValue() - 1L);
  }

  static Comparator<String> alfabetica() {
    return Collator.getInstance(Locale.of("pt", "BR"))::compare;
  }

  List<Lancado> todos() {
    List<PontoChampions> aMao = lancados.findAllByOrderById();
    List<Lancado> l = new ArrayList<>(aMao.stream().map(Pontuacao::daMao).toList());
    l.addAll(sozinhos(aMao));
    return l;
  }

  private static Lancado daMao(PontoChampions p) {
    return new Lancado(
        p.turmaId(),
        p.semana(),
        p.semana(),
        p.criterioId(),
        null,
        null,
        "",
        p.alunoIds().stream().sorted().toList(),
        p.quantidade(),
        p.pontos(),
        p.por());
  }

  private List<Lancado> sozinhos(List<PontoChampions> aMao) {
    Map<Origem, Long> daOrigem = new HashMap<>();
    for (CriterioChampions c : criterios.findByRemovidoFalseOrderById())
      if (c.origem() != null) daOrigem.put(Origem.valueOf(c.origem()), c.id());
    // O que já foi lançado à mão na semana era pelas mesmas apresentações: não soma de novo.
    Map<List<Object>, JaLancados> ja = new HashMap<>();
    for (PontoChampions p : aMao)
      if (p.criterioId() == daOrigem.get(Origem.THEMATIC))
        ja.put(List.of(p.turmaId(), p.semana()), new JaLancados(p));
    List<Lancado> l = new ArrayList<>();
    for (PontosAutomaticos a : automaticos)
      for (var p : a.todos()) {
        LocalDate semana = segundaDe(p.data());
        JaLancados antes =
            p.origem() == Origem.THEMATIC ? ja.get(List.of(p.turmaId(), semana)) : null;
        List<Long> alunos =
            p.alunoIds().stream().filter(id -> antes == null || !antes.tirar(id)).toList();
        if (alunos.isEmpty()) continue;
        l.add(
            new Lancado(
                p.turmaId(),
                semana,
                p.data(),
                daOrigem.get(p.origem()),
                a.fonte(),
                p.fonteId(),
                p.tema(),
                alunos,
                alunos.size(),
                p.cada(),
                ""));
      }
    return l;
  }

  /** Quanto um encontro ou uma Thematic Class deu até agora. */
  public int daFonte(Fonte fonte, long id) {
    return todos().stream()
        .filter(p -> p.fonte() == fonte && p.fonteId() == id)
        .mapToInt(Lancado::total)
        .sum();
  }

  /**
   * @param periodo de 1 a 4, o trimestre deste ano; ou geral
   */
  static boolean noPeriodo(LocalDate semana, String periodo) {
    return periodo.equals(GERAL)
        || (semana.getYear() == Datas.hoje().getYear() && trimestre(semana).equals(periodo));
  }

  private static String trimestre(LocalDate dia) {
    return "" + ((dia.getMonthValue() + 2) / 3);
  }

  static String professor(TurmaEmAula t, Map<Long, String> nomes) {
    return "Teacher " + nomes.get(t.professorId()).split(" ")[0];
  }

  Map<Long, String> professores() {
    return equipe.todas().stream().collect(Collectors.toMap(Pessoa::id, Pessoa::nome));
  }

  /** O trimestre de hoje. */
  public Placar doTrimestre() {
    return placar(base(), trimestre(Datas.hoje()));
  }

  /** Os quatro trimestres deste ano e o geral. */
  public Map<String, Placar> placares() {
    Base b = base();
    Map<String, Placar> l = new LinkedHashMap<>();
    for (String p : PERIODOS) l.put(p, placar(b, p));
    return l;
  }

  private Base base() {
    List<TurmaEmAula> ativas = turmas.todas().stream().filter(TurmaEmAula::ativa).toList();
    Set<Long> ids = ativas.stream().map(TurmaEmAula::id).collect(Collectors.toSet());
    List<Lancado> l = todos().stream().filter(p -> ids.contains(p.turmaId())).toList();
    return new Base(ativas, l, professores(), nomes(l));
  }

  Map<Long, AlunoResumo> nomes(Collection<Lancado> l) {
    return cadastro.achar(l.stream().flatMap(p -> p.alunoIds().stream()).distinct().toList());
  }

  private static Placar placar(Base b, String periodo) {
    List<Lancado> l = b.pontos.stream().filter(p -> noPeriodo(p.semana(), periodo)).toList();
    LocalDate ate = l.stream().map(Lancado::semana).max(Comparator.naturalOrder()).orElse(null);
    Map<Long, List<Lancado>> porTurma = l.stream().collect(Collectors.groupingBy(Lancado::turmaId));
    List<TurmaNoPlacar> lista = new ArrayList<>();
    List<PessoaNoPlacar> pessoas = new ArrayList<>();
    for (TurmaEmAula t : b.turmas) {
      List<Lancado> dela = porTurma.getOrDefault(t.id(), List.of());
      lista.add(
          new TurmaNoPlacar(
              t.id(),
              t.nome(),
              t.emoji(),
              professor(t, b.professores),
              dela.stream().mapToInt(Lancado::total).sum(),
              dela.stream().filter(p -> p.semana().equals(ate)).mapToInt(Lancado::total).sum(),
              0));
      Map<Long, Integer> porAluno = new LinkedHashMap<>();
      dela.forEach(p -> p.alunoIds().forEach(id -> porAluno.merge(id, p.cada(), Integer::sum)));
      porAluno.forEach((id, pontos) -> {
        String nome = b.alunos.get(id).nome();
        if (!nome.equals(Anonimizacao.ANONIMO))
          pessoas.add(new PessoaNoPlacar(Texto.doisNomes(nome), t.nome(), t.emoji(), pontos));
      });
    }
    lista.sort(
        Comparator.comparingInt(TurmaNoPlacar::pontos)
            .reversed()
            .thenComparing(TurmaNoPlacar::nome, alfabetica()));
    pessoas.sort(
        Comparator.comparingInt(PessoaNoPlacar::pontos)
            .reversed()
            .thenComparing(PessoaNoPlacar::nome, alfabetica()));
    return new Placar(ate, comPosicao(lista), pessoas);
  }

  private static List<TurmaNoPlacar> comPosicao(List<TurmaNoPlacar> ordenada) {
    List<TurmaNoPlacar> l = new ArrayList<>();
    for (int i = 0; i < ordenada.size(); i++) {
      TurmaNoPlacar t = ordenada.get(i);
      TurmaNoPlacar antes = l.isEmpty() ? null : l.getLast();
      int posicao = antes != null && antes.pontos == t.pontos ? antes.posicao : i + 1;
      l.add(new TurmaNoPlacar(t.id, t.nome, t.emoji, t.professor, t.pontos, t.semana, posicao));
    }
    return l;
  }
}
