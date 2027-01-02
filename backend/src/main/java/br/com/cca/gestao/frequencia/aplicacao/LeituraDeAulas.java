package br.com.cca.gestao.frequencia.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.arquivos.aplicacao.Fotos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Horario;
import br.com.cca.gestao.compartilhado.valor.Paginas;
import br.com.cca.gestao.frequencia.dominio.Aula;
import br.com.cca.gestao.frequencia.dominio.Correcao;
import br.com.cca.gestao.frequencia.dominio.Presenca;
import br.com.cca.gestao.frequencia.dominio.Reposicao;
import br.com.cca.gestao.frequencia.infra.AulaRepository;
import br.com.cca.gestao.frequencia.infra.Contagens;
import br.com.cca.gestao.frequencia.infra.Contagens.Conta;
import br.com.cca.gestao.frequencia.infra.CorrecaoRepository;
import br.com.cca.gestao.frequencia.infra.ReposicaoRepository;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula.LivroEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.text.Collator;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Como as aulas aparecem nas telas. */
@Service
@Transactional(readOnly = true)
public class LeituraDeAulas {
  public record Registro(String por, Instant em) {}

  public record ReposicaoDaFalta(LocalDate data, boolean feita) {}

  /**
   * @param reposicao desta falta, marcada ou já feita
   */
  public record AlunoNaAula(
      long id,
      long foto,
      String codigo,
      String nome,
      Presenca.Situacao situacao,
      String justificativa,
      ReposicaoDaFalta reposicao) {}

  /**
   * @param faltou não estava na aula em que a tarefa é conferida
   */
  public record AlunoNaTarefa(
      long id, long foto, String nome, Aula.Entrega situacao, boolean faltou) {}

  /** A tarefa passada na aula anterior, conferida nesta. */
  public record TarefaAnterior(
      LocalDate data,
      String texto,
      Paginas paginas,
      Integer unidade,
      boolean podeConferir,
      List<AlunoNaTarefa> alunos) {}

  /**
   * @param proxima {@code null} quando o livro acabou
   */
  public record LivroPaginas(Integer total, Integer ultima, Integer proxima, Integer meta) {}

  public record MudancaVista(
      String aluno, Presenca.Situacao de, Presenca.Situacao para, String justificativa) {}

  public record CorrecaoVista(
      long id,
      long turmaId,
      String turma,
      LocalDate data,
      List<MudancaVista> mudancas,
      String motivo,
      Correcao.Situacao situacao,
      String por,
      Instant em,
      String decididaPor) {}

  /**
   * @param registro preenchido quando a chamada foi salva: é o que marca a aula como dada
   * @param planejado só para consulta: o conteúdo ministrado é registrado à parte
   * @param foraDoDia a data não é um dia normal de aula desta turma
   */
  public record AulaCompleta(
      long turmaId,
      String turma,
      String livro,
      List<Horario> horarios,
      LocalDate data,
      Registro registro,
      boolean futura,
      boolean foraDoDia,
      boolean podeRegistrar,
      boolean podeJustificar,
      boolean podeAprovar,
      boolean podePlanejar,
      LivroPaginas livroPaginas,
      PlanosDeAula.Planejado planejado,
      @JsonUnwrapped Aula.Conteudo escrito,
      Integer unidades,
      TarefaAnterior tarefaAnterior,
      List<AlunoNaAula> alunos,
      List<CorrecaoVista> correcoes) {}

  public record AulaResumo(
      LocalDate data,
      long presencas,
      long faltas,
      long justificadas,
      String conteudo,
      String tarefa,
      Paginas tarefaPaginas,
      Integer tarefaUnidade,
      Paginas paginas,
      String por,
      boolean correcaoPendente) {}

  public record AulasDaTurma(
      long id,
      String nome,
      List<Horario> horarios,
      boolean podeRegistrar,
      List<AulaResumo> aulas) {}

  private final AulaRepository aulas;
  private final CorrecaoRepository correcoes;
  private final ReposicaoRepository reposicoes;
  private final Contagens contagens;
  private final Alcances alcances;
  private final TurmasEmAula turmas;
  private final CadastroDeAlunos alunos;
  private final PlanosDeAula planos;
  private final TravaDasTarefas trava;
  private final Fotos fotos;

  LeituraDeAulas(
      AulaRepository aulas,
      CorrecaoRepository correcoes,
      ReposicaoRepository reposicoes,
      Contagens contagens,
      Alcances alcances,
      TurmasEmAula turmas,
      CadastroDeAlunos alunos,
      PlanosDeAula planos,
      TravaDasTarefas trava,
      Fotos fotos) {
    this.fotos = fotos;
    this.trava = trava;
    this.planos = planos;
    this.aulas = aulas;
    this.correcoes = correcoes;
    this.reposicoes = reposicoes;
    this.contagens = contagens;
    this.alcances = alcances;
    this.turmas = turmas;
    this.alunos = alunos;
  }

  public AulasDaTurma listar(long turmaId, UsuarioAtual quem) {
    TurmaEmAula t = alcances.turma(turmaId, quem);
    Map<Long, Conta> contas = contagens.porAula(turmaId);
    Set<Long> pendentes = pendentes().stream().map(c -> c.aula().id()).collect(Collectors.toSet());
    return new AulasDaTurma(
        t.id(),
        t.nome(),
        t.horarios(),
        alcances.registra(t, Datas.hoje(), quem),
        aulas.findByTurmaIdOrderByDataDesc(turmaId).stream()
            .map(a -> {
              Conta c = contas.getOrDefault(a.id(), Conta.ZERO);
              Aula.Conteudo e = a.escrito();
              return new AulaResumo(
                  a.data(),
                  c.presencas(),
                  c.faltas(),
                  c.justificadas(),
                  e.conteudo(),
                  e.tarefa(),
                  e.tarefaPaginas(),
                  e.tarefaUnidade(),
                  e.paginas(),
                  a.por(),
                  pendentes.contains(a.id()));
            })
            .toList());
  }

  public List<CorrecaoVista> correcoesPendentes() {
    Map<Long, String> nomes =
        turmas.todas().stream().collect(Collectors.toMap(TurmaEmAula::id, TurmaEmAula::nome));
    return vistas(pendentes(), nomes);
  }

  private List<Correcao> pendentes() {
    return correcoes.findBySituacaoOrderById(Correcao.Situacao.PENDENTE);
  }

  private List<CorrecaoVista> vistas(List<Correcao> l, Map<Long, String> turmas) {
    Map<Long, AlunoResumo> pessoas =
        alunos.achar(
            l.stream()
                .flatMap(c -> c.mudancas().stream())
                .map(Correcao.Mudanca::alunoId)
                .distinct()
                .toList());
    return l.stream()
        .map(c ->
            new CorrecaoVista(
                c.id(),
                c.aula().turmaId(),
                turmas.get(c.aula().turmaId()),
                c.aula().data(),
                c.mudancas().stream()
                    .map(m ->
                        new MudancaVista(
                            pessoas.get(m.alunoId()).nome(), m.de(), m.para(), m.justificativa()))
                    .toList(),
                c.motivo(),
                c.situacao(),
                c.por(),
                c.em(),
                c.decididaPor()))
        .toList();
  }

  public AulaCompleta ver(long turmaId, String data, UsuarioAtual quem) {
    return montar(alcances.dia(turmaId, data, quem), quem);
  }

  /** Quem estava na chamada; antes dela, quem está na turma no dia. */
  static Collection<Long> alunosDe(Alcances.Dia d) {
    return d.aula().isPresent()
        ? d.aula().get().presencas().keySet()
        : d.turma().alunosEm(d.data());
  }

  /** A última aula dada antes do dia, se teve tarefa. Tarefa mais antiga já teve a sua vez. */
  Optional<Aula> comTarefaAntes(long turmaId, LocalDate dia) {
    return antes(aulas.findByTurmaIdOrderByDataDesc(turmaId), dia)
        .findFirst()
        .filter(a -> a.escrito().temTarefa());
  }

  private static java.util.stream.Stream<Aula> antes(List<Aula> daTurma, LocalDate dia) {
    return daTurma.stream().filter(a -> a.data().isBefore(dia));
  }

  /** A tarefa que conta na nota de um livro já fechado não muda mais: mudaria o boletim. */
  boolean tarefaFechada(TurmaEmAula t, int ciclo, Integer unidade, UsuarioAtual quem) {
    LivroEmAula l = t.livros().get(ciclo - 1);
    return unidade != null
        && l.contaTarefas()
        && trava.notasFechadas(t.id(), ciclo, t.ativa() && l.fim() == null, quem);
  }

  AulaCompleta montar(Alcances.Dia d, UsuarioAtual quem) {
    TurmaEmAula t = d.turma();
    LocalDate data = d.data();
    LivroEmAula livro = t.livroEm(data);
    Optional<Aula> aula = d.aula();
    Map<Long, Presenca> presencas = aula.map(Aula::presencas).orElse(Map.of());
    List<Aula> daTurma = aulas.findByTurmaIdOrderByDataDesc(t.id());
    List<Aula> doLivro = antes(daTurma, data).filter(a -> a.ciclo() == livro.ciclo()).toList();
    boolean registra = alcances.registra(t, data, quem);

    Collator alfabetica = Collator.getInstance(Locale.of("pt", "BR"));
    List<AlunoResumo> pessoas = new ArrayList<>(alunos.achar(alunosDe(d)).values());
    pessoas.sort(Comparator.comparing(AlunoResumo::nome, alfabetica));
    Map<Long, Long> versoes =
        fotos.versoes(Fotos.Dono.ALUNO, pessoas.stream().map(AlunoResumo::id).toList());
    Map<Long, ReposicaoDaFalta> repostas =
        reposicoes.findByTurmaIdAndDataFalta(t.id(), data).stream()
            .filter(r -> r.situacao() != Reposicao.Situacao.FALTOU)
            .collect(
                Collectors.toMap(
                    r -> r.falta().alunoId(),
                    r ->
                        new ReposicaoDaFalta(
                            r.encontro().data(), r.situacao() == Reposicao.Situacao.FEITA)));

    TarefaAnterior anterior =
        antes(daTurma, data)
            .findFirst()
            .filter(a -> a.escrito().temTarefa())
            .map(a -> {
              Aula.Conteudo e = a.escrito();
              Map<Long, Aula.Entrega> entregas = a.entregas();
              return new TarefaAnterior(
                  a.data(),
                  e.tarefa(),
                  e.tarefaPaginas(),
                  e.tarefaUnidade(),
                  registra
                      && !data.isAfter(Datas.hoje())
                      && !tarefaFechada(t, a.ciclo(), e.tarefaUnidade(), quem),
                  pessoas.stream()
                      .map(p ->
                          new AlunoNaTarefa(
                              p.id(),
                              versoes.getOrDefault(p.id(), 0L),
                              p.nome(),
                              entregas.get(p.id()),
                              presencas.containsKey(p.id())
                                  && presencas.get(p.id()).situacao()
                                      != Presenca.Situacao.PRESENTE))
                      .toList());
            })
            .orElse(null);

    return new AulaCompleta(
        t.id(),
        t.nome(),
        livro.nome(),
        t.horarios(),
        data,
        aula.map(a -> new Registro(a.por(), a.em())).orElse(null),
        data.isAfter(Datas.hoje()),
        t.aulasEm(data).isEmpty(),
        registra,
        alcances.justifica(t, quem),
        t.ativa() && alcances.aprova(quem),
        alcances.planeja(t, data, quem),
        paginas(livro, doLivro, t.metaPaginas()),
        quem.pode("planejamento:ver") ? planos.de(t.id(), data).orElse(null) : null,
        escrito(aula, doLivro),
        livro.unidades(),
        anterior,
        pessoas.stream()
            .map(p -> {
              Presenca x = presencas.get(p.id());
              return new AlunoNaAula(
                  p.id(),
                  versoes.getOrDefault(p.id(), 0L),
                  p.codigo(),
                  p.nome(),
                  x == null ? null : x.situacao(),
                  x == null ? "" : x.justificativa(),
                  repostas.get(p.id()));
            })
            .toList(),
        aula.map(a -> vistas(correcoes.findByAulaIdOrderByIdDesc(a.id()), Map.of(t.id(), t.nome())))
            .orElse(List.of()));
  }

  /** Sem tarefa, sugere a unidade da última: a turma costuma continuar nela. */
  private static Aula.Conteudo escrito(Optional<Aula> aula, List<Aula> doLivro) {
    Aula.Conteudo e =
        aula.map(Aula::escrito).orElse(new Aula.Conteudo("", "", "", null, "", null, null));
    if (e.temTarefa()) return e;
    Integer unidade =
        doLivro.stream()
            .map(a -> a.escrito().tarefaUnidade())
            .filter(java.util.Objects::nonNull)
            .findFirst()
            .orElse(null);
    return new Aula.Conteudo(
        e.conteudo(), e.atividades(), e.observacao(), e.paginas(), "", null, unidade);
  }

  private static LivroPaginas paginas(LivroEmAula livro, List<Aula> antes, Integer meta) {
    int ultima =
        antes.stream()
            .map(a -> a.escrito().paginas())
            .filter(java.util.Objects::nonNull)
            .mapToInt(Paginas::ate)
            .max()
            .orElse(0);
    Integer total = livro.paginas();
    return new LivroPaginas(
        total,
        ultima == 0 ? null : ultima,
        total != null && ultima >= total ? null : (Integer) (ultima + 1),
        meta);
  }

  /** Dias com chamada salva, por turma, a partir de uma data. */
  Map<Long, Set<LocalDate>> dadasDesde(LocalDate de) {
    return aulas.findByDataGreaterThanEqual(de).stream()
        .collect(
            Collectors.groupingBy(
                Aula::turmaId,
                Collectors.mapping(Aula::data, Collectors.toCollection(HashSet::new))));
  }
}
