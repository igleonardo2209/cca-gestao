package br.com.cca.gestao.turmas.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.arquivos.aplicacao.Fotos;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.LivroResumo;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.historico.Movimentos.Movimento;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Horario;
import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.equipe.aplicacao.Pessoa;
import br.com.cca.gestao.turmas.dominio.Substituicao;
import br.com.cca.gestao.turmas.dominio.Turma;
import br.com.cca.gestao.turmas.dominio.Vinculo;
import br.com.cca.gestao.turmas.infra.SubstituicaoRepository;
import br.com.cca.gestao.turmas.infra.TurmaRepository;
import br.com.cca.gestao.turmas.infra.VinculoRepository;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.text.Collator;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Quem vê quais turmas, e como elas aparecem nas telas. */
@Service
@Transactional(readOnly = true)
public class LeituraDeTurmas {
  public enum Lotacao {
    LIVRE,
    QUASE,
    LOTADA
  }

  /** FORMANDA está no último livro do curso; FORMADA encerrou nele, com alguém aprovado. */
  public enum Formatura {
    FORMANDA,
    FORMADA
  }

  /** Quem dá a aula hoje no lugar do titular. */
  public record Substituto(String nome, LocalDate ate) {}

  /**
   * @param semAvaliacao o livro ainda não tem avaliação em uso: a turma funciona, mas não recebe
   *     notas
   */
  public record Resumo(
      long id,
      String codigo,
      String nome,
      String emoji,
      String idioma,
      long livroId,
      long professorId,
      int ano,
      int capacidade,
      List<Horario> horarios,
      Turma.Situacao situacao,
      String livro,
      String nivel,
      String professor,
      Substituto substituto,
      List<Long> alunoIds,
      int vagas,
      Lotacao lotacao,
      boolean semAvaliacao,
      Formatura formatura) {
    public boolean ativa() {
      return situacao == Turma.Situacao.ATIVA;
    }

    public boolean emAndamento() {
      return situacao != Turma.Situacao.ENCERRADA;
    }
  }

  public record LivroDaTurma(String chave, String livro, boolean atual, boolean semAvaliacao) {}

  /**
   * @param desde primeira prova obrigatória, a partir de 1; as anteriores são opcionais
   */
  public record AlunoDaTurma(
      long id,
      long foto,
      String codigo,
      String nome,
      LocalDate inicio,
      LocalDate fim,
      Vinculo.Saida saida,
      int desde) {}

  public record SubstituicaoVista(
      long id,
      long substitutoId,
      String substituto,
      String titular,
      LocalDate inicio,
      LocalDate fim,
      String motivo,
      String por) {}

  /**
   * @param provas pelas unidades que cobrem; vazio sem avaliação
   * @param livros do primeiro ao atual
   */
  public record Completa(
      @JsonUnwrapped Resumo resumo,
      List<String> provas,
      List<LivroDaTurma> livros,
      List<AlunoDaTurma> alunos,
      List<SubstituicaoVista> substituicoes,
      List<Movimento> movimentos) {}

  private final TurmaRepository turmas;
  private final VinculoRepository vinculos;
  private final SubstituicaoRepository substituicoes;
  private final CadastroDeAlunos alunos;
  private final Catalogo catalogo;
  private final Equipe equipe;
  private final Movimentos movimentos;
  private final Configuracoes configuracoes;
  private final Fotos fotos;
  private final AprovadosNasTurmas aprovados;

  LeituraDeTurmas(
      TurmaRepository turmas,
      VinculoRepository vinculos,
      SubstituicaoRepository substituicoes,
      CadastroDeAlunos alunos,
      Catalogo catalogo,
      Equipe equipe,
      Movimentos movimentos,
      Configuracoes configuracoes,
      Fotos fotos,
      AprovadosNasTurmas aprovados) {
    this.aprovados = aprovados;
    this.fotos = fotos;
    this.turmas = turmas;
    this.vinculos = vinculos;
    this.substituicoes = substituicoes;
    this.alunos = alunos;
    this.catalogo = catalogo;
    this.equipe = equipe;
    this.movimentos = movimentos;
    this.configuracoes = configuracoes;
  }

  public List<Resumo> listar(UsuarioAtual quem) {
    return listar("turmas:ver", quem);
  }

  /** As turmas que a pessoa alcança com a permissão. */
  public List<Resumo> listar(String permissao, UsuarioAtual quem) {
    Predicate<Turma> alcance = alcance(permissao, quem);
    return resumir(turmas.findAllByOrderById().stream().filter(alcance).toList());
  }

  public Completa ver(long id, UsuarioAtual quem) {
    return montar(visivel(id, quem));
  }

  /** Fora do alcance da pessoa é o mesmo que não existir. */
  Turma visivel(long id, UsuarioAtual quem) {
    return turmas
        .findById(id)
        .filter(alcance("turmas:ver", quem))
        .orElseThrow(Falha::naoEncontrado);
  }

  Predicate<Turma> alcance(String permissao, UsuarioAtual quem) {
    return quem.permissoes().get(permissao) == Alcance.TODOS
        ? t -> true
        : deQuemDaAula(quem.colaboradorId());
  }

  /** Titular, ou substituto hoje: antes e depois do período, a turma some para ele. */
  Predicate<Turma> deQuemDaAula(long colaboradorId) {
    Set<Long> substitui =
        deHoje().stream()
            .filter(s -> s.substitutoId() == colaboradorId)
            .map(Substituicao::turmaId)
            .collect(Collectors.toSet());
    return t ->
        t.atual().professorId() == colaboradorId || (t.ativa() && substitui.contains(t.id()));
  }

  private List<Substituicao> deHoje() {
    LocalDate hoje = Datas.hoje();
    return substituicoes.findByFimGreaterThanEqualOrderById(hoje).stream()
        .filter(s -> s.noPeriodo(hoje, hoje))
        .toList();
  }

  Map<Long, String> nomesDaEquipe() {
    return equipe.todas().stream().collect(Collectors.toMap(Pessoa::id, Pessoa::nome));
  }

  private List<Resumo> resumir(List<Turma> l) {
    Map<Long, LivroResumo> livros = catalogo.livros();
    Map<Long, String> nomes = nomesDaEquipe();
    Map<Long, Substituicao> hoje =
        deHoje().stream().collect(Collectors.toMap(Substituicao::turmaId, s -> s));
    Map<Long, List<Long>> dentro =
        vinculos.findByFimIsNullOrderById().stream()
            .collect(
                Collectors.groupingBy(
                    Vinculo::turmaId, Collectors.mapping(Vinculo::alunoId, Collectors.toList())));
    Map<Long, Set<Integer>> comAprovados =
        aprovados.livrosComAprovados(
            l.stream()
                .filter(t -> t.situacao() == Turma.Situacao.ENCERRADA)
                .map(Turma::id)
                .toList());
    int alerta = configuracoes.regras().alertaOcupacao();
    return l.stream()
        .map(t -> {
          Turma.Dados d = t.dados();
          LivroResumo livro = livros.get(d.livroId());
          Substituicao s = hoje.get(t.id());
          List<Long> alunoIds = dentro.getOrDefault(t.id(), List.of());
          int cheia = alunoIds.size() * 100;
          return new Resumo(
              t.id(),
              t.codigo(),
              d.nome(),
              d.emoji(),
              livro.idioma(),
              d.livroId(),
              d.professorId(),
              d.ano(),
              d.capacidade(),
              d.horarios(),
              t.situacao(),
              livro.nome(),
              livro.nivel(),
              nomes.get(d.professorId()),
              s == null ? null : new Substituto(nomes.get(s.substitutoId()), s.fim()),
              alunoIds,
              Math.max(0, d.capacidade() - alunoIds.size()),
              cheia >= d.capacidade() * 100
                  ? Lotacao.LOTADA
                  : cheia >= d.capacidade() * alerta ? Lotacao.QUASE : Lotacao.LIVRE,
              t.atual().esquemaId() == null,
              formatura(t, livro, comAprovados));
        })
        .toList();
  }

  private static Formatura formatura(
      Turma t, LivroResumo livro, Map<Long, Set<Integer>> aprovados) {
    if (t.ativa()) return livro.ultimoDoCurso() ? Formatura.FORMANDA : null;
    boolean terminou =
        livro.proximoId() == null
            && aprovados.getOrDefault(t.id(), Set.of()).contains(t.numeroDoCiclo());
    return terminou ? Formatura.FORMADA : null;
  }

  List<String> provas(Turma t) {
    Long esquema = t.atual().esquemaId();
    return esquema == null ? List.of() : catalogo.provas(esquema);
  }

  Completa montar(Turma t) {
    Map<Long, LivroResumo> livros = catalogo.livros();
    Map<Long, String> nomes = nomesDaEquipe();
    List<Vinculo> passagens = vinculos.findByTurmaIdOrderById(t.id());
    Map<Long, AlunoResumo> pessoas =
        alunos.achar(passagens.stream().map(Vinculo::alunoId).distinct().toList());
    Map<Long, Long> versoes = fotos.versoes(Fotos.Dono.ALUNO, pessoas.keySet());
    Collator alfabetica = Collator.getInstance(Locale.of("pt", "BR"));
    return new Completa(
        resumir(List.of(t)).getFirst(),
        provas(t),
        IntStream.rangeClosed(1, t.numeroDoCiclo())
            .mapToObj(n ->
                new LivroDaTurma(
                    t.chave(n),
                    livros.get(t.ciclo(n).livroId()).nome(),
                    n == t.numeroDoCiclo(),
                    t.ciclo(n).esquemaId() == null))
            .toList(),
        passagens.stream()
            .map(v -> {
              AlunoResumo a = pessoas.get(v.alunoId());
              return new AlunoDaTurma(
                  a.id(),
                  versoes.getOrDefault(a.id(), 0L),
                  a.codigo(),
                  a.nome(),
                  v.inicio(),
                  v.fim(),
                  v.saida(),
                  v.desde());
            })
            .sorted(Comparator.comparing(AlunoDaTurma::nome, alfabetica))
            .toList(),
        substituicoes.findByTurmaIdOrderByInicioDescIdDesc(t.id()).stream()
            .map(s ->
                new SubstituicaoVista(
                    s.id(),
                    s.substitutoId(),
                    nomes.get(s.substitutoId()),
                    nomes.get(s.titularId()),
                    s.inicio(),
                    s.fim(),
                    s.motivo(),
                    s.por()))
            .toList(),
        movimentos.de(Movimentos.Ficha.TURMA, t.id()));
  }
}
