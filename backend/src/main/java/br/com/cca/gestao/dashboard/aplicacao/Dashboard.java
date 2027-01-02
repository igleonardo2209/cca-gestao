package br.com.cca.gestao.dashboard.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.AlunosVisiveis;
import br.com.cca.gestao.calendario.aplicacao.Calendario;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.comunicados.aplicacao.Comunicados;
import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import br.com.cca.gestao.dashboard.aplicacao.Aniversarios.Aniversariante;
import br.com.cca.gestao.dashboard.infra.EscolhasNoBanco;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas.Lotacao;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas.Resumo;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** A página inicial. Cada parte vem vazia para quem não pode ver de onde ela sai. */
@Service
@Transactional(readOnly = true)
public class Dashboard {
  private static final int EVENTOS = 5;
  private static final int COMUNICADOS = 4;

  /** Como estava no fim do mês passado. */
  public record MesPassado(long ativos, long turmas) {}

  public record Numeros(
      long ativos,
      long inativos,
      long desistentes,
      long turmas,
      long emRisco,
      MesPassado mesPassado) {}

  public record TurmaCheia(
      long id, String nome, String emoji, int alunos, int capacidade, Lotacao lotacao) {}

  public record TurmaDoFiltro(
      long id, String nome, String idioma, long professorId, String professor) {}

  /**
   * @param preferencias {@code null} para quem ainda usa o padrão do cargo
   * @param diasEventos até quantos dias à frente os eventos são procurados
   * @param turmas as ativas, para os filtros dos gráficos
   */
  public record Pagina(
      Escolhas preferencias,
      Numeros numeros,
      List<TurmaCheia> lotacao,
      List<Aniversariante> aniversariantes,
      List<Atividades.Atividade> atividades,
      List<Calendario.Visto> eventos,
      int diasEventos,
      List<Comunicados.Resumo> comunicados,
      List<TurmaDoFiltro> turmas) {}

  private final AlunosVisiveis alunos;
  private final LeituraDeTurmas turmas;
  private final TurmasNoTempo noTempo;
  private final AlunosEmAtencao emAtencao;
  private final Aniversarios aniversarios;
  private final Atividades atividades;
  private final Calendario calendario;
  private final Comunicados comunicados;
  private final Configuracoes configuracoes;
  private final EscolhasNoBanco escolhas;

  Dashboard(
      AlunosVisiveis alunos,
      LeituraDeTurmas turmas,
      TurmasNoTempo noTempo,
      AlunosEmAtencao emAtencao,
      Aniversarios aniversarios,
      Atividades atividades,
      Calendario calendario,
      Comunicados comunicados,
      Configuracoes configuracoes,
      EscolhasNoBanco escolhas) {
    this.alunos = alunos;
    this.turmas = turmas;
    this.noTempo = noTempo;
    this.emAtencao = emAtencao;
    this.aniversarios = aniversarios;
    this.atividades = atividades;
    this.calendario = calendario;
    this.comunicados = comunicados;
    this.configuracoes = configuracoes;
    this.escolhas = escolhas;
  }

  public Pagina ver(UsuarioAtual quem) {
    LocalDate hoje = Datas.hoje();
    List<AlunosVisiveis.Visto> pessoas = alunos.listar(quem);
    List<Resumo> dela = quem.pode("turmas:ver") ? turmas.listar(quem) : List.of();
    List<Resumo> ativas = dela.stream().filter(Resumo::ativa).toList();
    int dias = configuracoes.regras().diasEventos();
    return new Pagina(
        escolhas.ler(quem.id(), Escolhas.class).orElse(null),
        numeros(pessoas, ativas.size(), hoje, quem),
        lotacao(ativas),
        aniversarios.doMes(hoje.getMonthValue(), pessoas, dela, quem),
        atividades.ultimas(pessoas, dela, quem),
        eventos(hoje, dias, quem),
        dias,
        quem.pode("comunicados:ver")
            ? comunicados.listar(quem).stream()
                .filter(c -> !c.basico().agendado())
                .limit(COMUNICADOS)
                .toList()
            : List.of(),
        ativas.stream()
            .map(t ->
                new TurmaDoFiltro(t.id(), t.nome(), t.idioma(), t.professorId(), t.professor()))
            .toList());
  }

  private Numeros numeros(
      List<AlunosVisiveis.Visto> pessoas, long ativas, LocalDate hoje, UsuarioAtual quem) {
    LocalDate fimDoMes = hoje.withDayOfMonth(1).minusDays(1);
    AlunosVisiveis.Historico historico = alunos.historico();
    return new Numeros(
        pessoas.stream().filter(AlunosVisiveis.Visto::ativo).count(),
        pessoas.stream().filter(AlunosVisiveis.Visto::inativo).count(),
        pessoas.stream().filter(AlunosVisiveis.Visto::desistente).count(),
        ativas,
        emAtencao.listar(null, null, quem).stream()
            .map(AlunosEmAtencao.Visto::alunoId)
            .distinct()
            .count(),
        new MesPassado(
            pessoas.stream().filter(a -> historico.ativo(a, fimDoMes)).count(),
            noTempo.ativasEm(fimDoMes, quem)));
  }

  /** As mais cheias primeiro. */
  private static List<TurmaCheia> lotacao(List<Resumo> ativas) {
    return ativas.stream()
        .filter(t -> t.lotacao() != Lotacao.LIVRE)
        .map(t ->
            new TurmaCheia(
                t.id(), t.nome(), t.emoji(), t.alunoIds().size(), t.capacidade(), t.lotacao()))
        .sorted(Comparator.comparingDouble(t -> -(double) t.alunos / t.capacidade))
        .toList();
  }

  /** Os que ainda não acabaram. */
  private List<Calendario.Visto> eventos(LocalDate hoje, int dias, UsuarioAtual quem) {
    if (!quem.pode("calendario:ver")) return List.of();
    String agora = LocalTime.now(Datas.ZONA).toString().substring(0, 5);
    return calendario.entre(hoje, hoje.plusDays(dias), quem).stream()
        .filter(
            e -> e.fim().isAfter(hoje) || e.horaFim().isEmpty() || e.horaFim().compareTo(agora) > 0)
        .limit(EVENTOS)
        .toList();
  }

  @Transactional
  public Escolhas escolher(Escolhas novas, UsuarioAtual quem) {
    escolhas.gravar(quem.id(), novas);
    return novas;
  }

  /** Volta ao padrão do cargo. */
  @Transactional
  public void restaurar(UsuarioAtual quem) {
    escolhas.apagar(quem.id());
  }
}
