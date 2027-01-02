package br.com.cca.gestao.dashboard.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.AlunosVisiveis;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasNoDashboard;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasNoDashboard.Medias;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.memoria.Memoria;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import br.com.cca.gestao.dashboard.aplicacao.Periodo.Intervalo;
import br.com.cca.gestao.frequencia.aplicacao.AulasNosRelatorios;
import br.com.cca.gestao.frequencia.aplicacao.AulasNosRelatorios.AulaDada;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas.Resumo;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Os gráficos do dashboard. Cada um vem vazio para quem não pode ver de onde ele sai. */
@Service
@Transactional(readOnly = true)
public class Graficos {
  /**
   * @param professor o titular de hoje
   */
  public record Filtro(String periodo, String idioma, Long turma, Long professor) {
    boolean vazio() {
      return idioma.isEmpty() && turma == null && professor == null;
    }

    boolean aceita(TurmaEmAula t) {
      return (idioma.isEmpty() || t.idioma().equals(idioma))
          && (turma == null || t.id() == turma)
          && (professor == null || t.professorId() == professor);
    }
  }

  /**
   * @param nome da barra ou, nas séries de tempo, a data em que o intervalo começa
   * @param chave endereço dos registros por trás do ponto
   */
  public record Ponto(
      String nome, Number valor, @JsonInclude(JsonInclude.Include.NON_NULL) String chave) {}

  public record Series(
      List<Ponto> idiomas,
      List<Ponto> turmas,
      List<Ponto> ocupacao,
      List<Ponto> medias,
      List<Ponto> desempenho,
      List<Ponto> aprovacao,
      List<Ponto> frequencia,
      List<Ponto> evolucao) {}

  /**
   * @param intervalo semana ou mes
   * @param limiteFrequencia em %
   * @param mediaMinima {@code null} quando as turmas usam médias diferentes
   */
  public record Dados(
      String intervalo, int limiteFrequencia, BigDecimal mediaMinima, Series series) {}

  private final TurmasEmAula turmas;
  private final LeituraDeTurmas leitura;
  private final LivrosDasTurmas livros;
  private final AlunosVisiveis alunos;
  private final NotasNoDashboard notas;
  private final AulasNosRelatorios aulas;
  private final Catalogo catalogo;
  private final Configuracoes configuracoes;
  private final Memoria memoria;

  Graficos(
      TurmasEmAula turmas,
      LeituraDeTurmas leitura,
      LivrosDasTurmas livros,
      AlunosVisiveis alunos,
      NotasNoDashboard notas,
      AulasNosRelatorios aulas,
      Catalogo catalogo,
      Configuracoes configuracoes,
      Memoria memoria) {
    this.turmas = turmas;
    this.leitura = leitura;
    this.livros = livros;
    this.alunos = alunos;
    this.notas = notas;
    this.aulas = aulas;
    this.catalogo = catalogo;
    this.configuracoes = configuracoes;
    this.memoria = memoria;
  }

  public Dados ver(Filtro f, UsuarioAtual quem) {
    return memoria.de("graficos", quem, f, () -> montar(f, quem));
  }

  private Dados montar(Filtro f, UsuarioAtual quem) {
    Periodo periodo = Periodo.de(f.periodo).orElseThrow(Falha::invalido);
    LocalDate hoje = Datas.hoje();
    List<Intervalo> partes = periodo.intervalos(hoje);
    LocalDate de = periodo.inicio(hoje);
    // As encerradas contam no que já aconteceu.
    List<TurmaEmAula> filtradas =
        quem.pode("turmas:ver")
            ? turmas.visiveis("turmas:ver", quem).stream().filter(f::aceita).toList()
            : List.of();
    Set<Long> ids = filtradas.stream().map(TurmaEmAula::id).collect(Collectors.toSet());
    List<Resumo> ativas =
        ids.isEmpty()
            ? List.of()
            : leitura.listar(quem).stream().filter(t -> ids.contains(t.id()) && t.ativa()).toList();
    // Sem filtro, a escola toda vem do cadastro: inclui quem ainda não tem turma.
    boolean escola = f.vazio() && alunos.todos(quem);
    boolean veNotas = quem.pode("avaliacoes:ver");
    Medias medias = veNotas ? medias(ids, quem) : new Medias(Map.of(), Map.of(), null);
    return new Dados(
        periodo.mensal ? "mes" : "semana",
        configuracoes.regras().alertaFrequencia(),
        medias.minima(),
        new Series(
            escola ? idiomasDaEscola() : idiomasDasTurmas(ativas),
            maiorPrimeiro(ativas.stream().map(t -> daTurma(t, t.alunoIds().size()))),
            maiorPrimeiro(
                ativas.stream().map(t -> daTurma(t, t.alunoIds().size() * 100.0 / t.capacidade()))),
            maiorPrimeiro(
                medias.turmas().entrySet().stream()
                    .map(e -> new Ponto(e.getKey().turma(), e.getValue(), e.getKey().chave()))),
            maiorPrimeiro(
                medias.criterios().entrySet().stream()
                    .map(e -> new Ponto(e.getKey(), e.getValue(), null))),
            veNotas ? aprovacao(ids, de) : List.of(),
            quem.pode("frequencia:ver") ? frequencia(ids, partes) : List.of(),
            escola ? evolucaoDaEscola(partes, quem) : evolucaoDasTurmas(filtradas, partes)));
  }

  private static Ponto daTurma(Resumo t, Number valor) {
    return new Ponto(t.nome(), valor, Long.toString(t.id()));
  }

  private static List<Ponto> maiorPrimeiro(Stream<Ponto> l) {
    return l.sorted(Comparator.comparingDouble((Ponto p) -> -p.valor.doubleValue())).toList();
  }

  private Medias medias(Set<Long> ids, UsuarioAtual quem) {
    List<TurmaNoLivro> atuais =
        livros.visiveis("avaliacoes:ver", quem).stream()
            .filter(t -> t.emCurso() && ids.contains(t.turmaId()))
            .toList();
    return notas.medias(atuais);
  }

  private List<Ponto> idiomasDaEscola() {
    Map<Long, Long> n = alunos.porIdioma();
    return maiorPrimeiro(
        catalogo.idiomas().stream()
            .filter(i -> n.containsKey(i.id()))
            .map(i -> new Ponto(i.nome(), n.get(i.id()), i.nome())));
  }

  private static List<Ponto> idiomasDasTurmas(List<Resumo> ativas) {
    Map<String, Set<Long>> m = new LinkedHashMap<>();
    for (Resumo t : ativas)
      if (!t.alunoIds().isEmpty())
        m.computeIfAbsent(t.idioma(), k -> new HashSet<>()).addAll(t.alunoIds());
    return maiorPrimeiro(
        m.entrySet().stream().map(e -> new Ponto(e.getKey(), e.getValue().size(), null)));
  }

  /** Vazio quando nenhum livro foi fechado no período. */
  private List<Ponto> aprovacao(Set<Long> ids, LocalDate de) {
    Map<String, Long> n = notas.fechados(ids, de);
    return n.isEmpty()
        ? List.of()
        : Stream.of("APROVADO", "REPROVADO")
            .map(r -> new Ponto(r, n.getOrDefault(r, 0L), null))
            .toList();
  }

  /** Começa no primeiro intervalo com aula. */
  private List<Ponto> frequencia(Set<Long> ids, List<Intervalo> partes) {
    List<AulaDada> dadas =
        aulas.dadas(partes.getFirst().de(), partes.getLast().ate()).stream()
            .filter(a -> ids.contains(a.turmaId()))
            .toList();
    List<Ponto> l = new ArrayList<>();
    for (Intervalo p : partes) {
      long presencas = 0;
      long faltas = 0;
      for (AulaDada a : dadas)
        if (p.tem(a.data())) {
          presencas += a.presencas();
          faltas += a.faltas();
        }
      long base = presencas + faltas;
      if (base > 0 || !l.isEmpty())
        l.add(new Ponto(p.de().toString(), base == 0 ? null : presencas * 100.0 / base, null));
    }
    return l;
  }

  private List<Ponto> evolucaoDaEscola(List<Intervalo> partes, UsuarioAtual quem) {
    List<AlunosVisiveis.Visto> todos = alunos.listar(quem);
    AlunosVisiveis.Historico historico = alunos.historico();
    return partes.stream()
        .map(p ->
            new Ponto(
                p.de().toString(),
                todos.stream().filter(a -> historico.ativo(a, p.ate())).count(),
                null))
        .toList();
  }

  private static List<Ponto> evolucaoDasTurmas(List<TurmaEmAula> l, List<Intervalo> partes) {
    return partes.stream()
        .map(p ->
            new Ponto(
                p.de().toString(),
                l.stream().flatMap(t -> t.alunosEm(p.ate()).stream()).distinct().count(),
                null))
        .toList();
  }
}
