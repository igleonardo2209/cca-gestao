package br.com.cca.gestao.planejamento.aplicacao;

import br.com.cca.gestao.calendario.aplicacao.Agenda;
import br.com.cca.gestao.calendario.aplicacao.Agendas;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Paginas;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.equipe.aplicacao.Pessoa;
import br.com.cca.gestao.frequencia.aplicacao.AulasDadas;
import br.com.cca.gestao.frequencia.aplicacao.AulasDadas.ComPaginas;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.Turmas;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.text.Collator;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Até onde cada turma ativa chegou no livro atual. */
@Service
@Transactional
public class Andamentos {
  private static final String VER = "turmas:ver";
  private static final String META = "meta:editar";
  private static final int DIAS_A_FRENTE = 730;
  private static final int MAX_META = 100;

  public enum Ritmo {
    NA_META,
    ABAIXO
  }

  /**
   * @param total {@code null} enquanto o livro não tem o total de páginas cadastrado
   * @param feitas página repetida em outra aula conta uma vez só
   * @param media páginas novas por aula, entre as aulas que registraram páginas
   * @param ritmo {@code null} sem meta ou sem páginas registradas
   */
  public record Resumo(
      long turmaId,
      String nome,
      String emoji,
      String professor,
      String livro,
      long livroId,
      Integer total,
      int feitas,
      Integer faltam,
      Double percentual,
      Double media,
      Integer meta,
      Ritmo ritmo) {}

  public record NaAula(LocalDate data, int de, int ate, int quantidade) {}

  /**
   * @param data {@code null} se passar do ano letivo cadastrado
   */
  public record Previsao(int aulas, LocalDate data) {}

  /**
   * @param puladas buracos antes da última página feita
   * @param aulas da mais nova para a mais antiga
   * @param previsao pela média da turma ou, sem ela, pela meta
   */
  public record Detalhe(
      @JsonUnwrapped Resumo resumo,
      List<Paginas> trechos,
      List<Paginas> puladas,
      List<NaAula> aulas,
      Previsao previsao,
      boolean podeMudarMeta) {}

  /**
   * @param percentual {@code null} sem o total de páginas do livro
   */
  public record NoLivro(TurmaEmAula turma, Double percentual) {}

  private final TurmasEmAula turmas;
  private final Turmas cadastro;
  private final AulasDadas aulas;
  private final Agendas agendas;
  private final Equipe equipe;

  Andamentos(
      TurmasEmAula turmas, Turmas cadastro, AulasDadas aulas, Agendas agendas, Equipe equipe) {
    this.turmas = turmas;
    this.cadastro = cadastro;
    this.aulas = aulas;
    this.agendas = agendas;
    this.equipe = equipe;
  }

  @Transactional(readOnly = true)
  public List<Resumo> listar(UsuarioAtual quem) {
    Map<Long, List<ComPaginas>> porTurma =
        aulas.comPaginas(null).stream().collect(Collectors.groupingBy(ComPaginas::turmaId));
    Map<Long, String> nomes = nomes();
    return turmas.visiveis(VER, quem).stream()
        .filter(TurmaEmAula::ativa)
        .map(t -> resumo(t, noLivro(t, porTurma.getOrDefault(t.id(), List.of())), nomes))
        .sorted(Comparator.comparing(Resumo::nome, Collator.getInstance(Locale.of("pt", "BR"))))
        .toList();
  }

  /** Todas as ativas, para quem já conferiu a permissão. */
  @Transactional(readOnly = true)
  public List<NoLivro> ativas() {
    Map<Long, List<ComPaginas>> porTurma =
        aulas.comPaginas(null).stream().collect(Collectors.groupingBy(ComPaginas::turmaId));
    return turmas.todas().stream()
        .filter(TurmaEmAula::ativa)
        .map(t -> {
          List<ComPaginas> suas = noLivro(t, porTurma.getOrDefault(t.id(), List.of()));
          return new NoLivro(t, resumo(t, suas, Map.of()).percentual());
        })
        .toList();
  }

  @Transactional(readOnly = true)
  public Detalhe ver(long turmaId, UsuarioAtual quem) {
    TurmaEmAula t = turma(turmaId, quem);
    List<ComPaginas> suas = noLivro(t, aulas.comPaginas(turmaId));
    Resumo r = resumo(t, suas, nomes());
    List<Paginas> trechos = trechos(t, suas);
    List<Paginas> puladas = new ArrayList<>();
    int esperada = 1;
    for (Paginas x : trechos) {
      if (x.de() > esperada) puladas.add(new Paginas(esperada, x.de() - 1));
      esperada = x.ate() + 1;
    }
    Double porAula = r.media != null ? r.media : r.meta == null ? null : (Double) (double) r.meta;
    Previsao previsao = null;
    if (r.faltam != null && r.faltam > 0 && porAula != null && porAula > 0) {
      int n = (int) Math.ceil(r.faltam / porAula);
      previsao = new Previsao(n, dataDaAula(t, n));
    }
    return new Detalhe(
        r,
        trechos,
        puladas,
        suas.reversed().stream()
            .map(a ->
                new NaAula(a.data(), a.paginas().de(), a.paginas().ate(), a.paginas().quantidade()))
            .toList(),
        previsao,
        t.alcanca(META, Datas.hoje(), quem));
  }

  public Detalhe mudarMeta(long turmaId, Integer paginas, UsuarioAtual quem) {
    if (!turma(turmaId, quem).alcanca(META, Datas.hoje(), quem))
      throw new Falha(403, "sem_permissao");
    Falha.exigir(paginas == null || (paginas >= 1 && paginas <= MAX_META));
    cadastro.mudarMeta(turmaId, paginas, quem);
    return ver(turmaId, quem);
  }

  private TurmaEmAula turma(long id, UsuarioAtual quem) {
    return turmas
        .visivel(id, VER, quem)
        .filter(TurmaEmAula::ativa)
        .orElseThrow(Falha::naoEncontrado);
  }

  private Map<Long, String> nomes() {
    return equipe.todas().stream().collect(Collectors.toMap(Pessoa::id, Pessoa::nome));
  }

  private static List<ComPaginas> noLivro(TurmaEmAula t, List<ComPaginas> l) {
    return l.stream().filter(a -> a.ciclo() == t.livro().ciclo()).toList();
  }

  private static Resumo resumo(TurmaEmAula t, List<ComPaginas> suas, Map<Long, String> nomes) {
    Integer total = t.livro().paginas();
    int feitas = trechos(t, suas).stream().mapToInt(Paginas::quantidade).sum();
    Double media = suas.isEmpty() ? null : (Double) ((double) feitas / suas.size());
    Integer meta = t.metaPaginas();
    return new Resumo(
        t.id(),
        t.nome(),
        t.emoji(),
        nomes.get(t.professorId()),
        t.livro().nome(),
        t.livro().livroId(),
        total,
        feitas,
        total == null ? null : (Integer) (total - feitas),
        total == null ? null : (Double) (feitas * 100.0 / total),
        media,
        meta,
        media == null || meta == null ? null : media >= meta ? Ritmo.NA_META : Ritmo.ABAIXO);
  }

  /** Já feitos, sem repetição. Se o total do livro diminuir depois, o que passa dele não conta. */
  private static List<Paginas> trechos(TurmaEmAula t, List<ComPaginas> suas) {
    int total = t.livro().paginas() == null ? Paginas.MAXIMO : t.livro().paginas();
    List<Paginas> r = new ArrayList<>();
    for (Paginas p :
        suas.stream()
            .map(ComPaginas::paginas)
            .sorted(Comparator.comparingInt(Paginas::de))
            .toList()) {
      if (p.de() > total) break;
      int ate = Math.min(p.ate(), total);
      if (!r.isEmpty() && p.de() <= r.getLast().ate() + 1) {
        Paginas u = r.removeLast();
        r.add(new Paginas(u.de(), Math.max(u.ate(), ate)));
      } else r.add(new Paginas(p.de(), ate));
    }
    return r;
  }

  /** Dia da enésima aula a partir de agora, pulando feriados e recessos. */
  private LocalDate dataDaAula(TurmaEmAula t, int n) {
    LocalDate hoje = Datas.hoje();
    Agenda agenda = agendas.entre(hoje, hoje.plusDays(DIAS_A_FRENTE));
    int restam = n;
    for (int i = 0; i <= DIAS_A_FRENTE; i++) {
      LocalDate dia = hoje.plusDays(i);
      if (agenda.temAula(t, dia) && !(i == 0 && aulas.dada(t.id(), dia)) && --restam == 0)
        return dia;
    }
    return null;
  }
}
