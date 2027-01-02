package br.com.cca.gestao.planejamento.aplicacao;

import br.com.cca.gestao.calendario.aplicacao.Agenda;
import br.com.cca.gestao.calendario.aplicacao.Agendas;
import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Horario;
import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.equipe.aplicacao.Pessoa;
import br.com.cca.gestao.frequencia.aplicacao.AulasDadas;
import br.com.cca.gestao.planejamento.dominio.Plano;
import br.com.cca.gestao.planejamento.infra.PlanoRepository;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.text.Collator;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Planos de aula: quem dá a aula escreve, a coordenação comenta. */
@Service
@Transactional
public class Planejamento {
  private static final String VER = "planejamento:ver";
  private static final int DIAS_A_FRENTE = 14;
  private static final int MAX_DIAS = 42;

  /**
   * @param inicio vazio, como o fim, quando a turma não tem aula nesse dia da semana
   * @param situacao a do plano, ou FALTA
   */
  public record AulaPlanejada(
      long turmaId,
      String turma,
      String emoji,
      String livro,
      String professor,
      LocalDate data,
      String inicio,
      String fim,
      String situacao,
      boolean podePlanejar) {}

  public record PlanoVisto(
      @JsonUnwrapped Plano.Dados dados,
      Plano.Situacao situacao,
      String por,
      Instant em,
      List<Plano.Comentario> comentarios,
      List<Plano.Edicao> edicoes) {}

  /**
   * @param dada a chamada desta aula já foi salva
   * @param proxima data da aula seguinte da turma
   */
  public record PlanoDaAula(
      @JsonUnwrapped AulaPlanejada aula,
      PlanoVisto plano,
      boolean podeComentar,
      boolean dada,
      LocalDate proxima) {}

  public record Falta(
      long turmaId,
      String turma,
      String emoji,
      String professor,
      List<LocalDate> datas,
      boolean podePlanejar) {}

  /**
   * @param dias quantos dias à frente são conferidos, contando hoje
   */
  public record Pendencias(int dias, List<Falta> faltam, List<AulaPlanejada> ajustes) {}

  private record Chave(long turmaId, LocalDate data) {}

  private final PlanoRepository planos;
  private final TurmasEmAula turmas;
  private final Agendas agendas;
  private final AulasDadas aulas;
  private final Equipe equipe;
  private final Configuracoes configuracoes;
  private final Fila fila;
  private final Avisos avisos;

  Planejamento(
      PlanoRepository planos,
      TurmasEmAula turmas,
      Agendas agendas,
      AulasDadas aulas,
      Equipe equipe,
      Configuracoes configuracoes,
      Fila fila,
      Avisos avisos) {
    this.avisos = avisos;
    this.planos = planos;
    this.turmas = turmas;
    this.agendas = agendas;
    this.aulas = aulas;
    this.equipe = equipe;
    this.configuracoes = configuracoes;
    this.fila = fila;
  }

  /** As aulas esperadas no período e as que já têm plano. */
  @Transactional(readOnly = true)
  public List<AulaPlanejada> entre(LocalDate de, LocalDate ate, UsuarioAtual quem) {
    Falha.exigir(!ate.isBefore(de) && ate.isBefore(de.plusDays(MAX_DIAS)));
    Agenda agenda = agendas.entre(de, ate);
    Map<Chave, Plano> gravados =
        planos.findByDataBetween(de, ate).stream()
            .collect(Collectors.toMap(p -> new Chave(p.turmaId(), p.data()), Function.identity()));
    Map<Long, String> nomes = nomes();
    List<AulaPlanejada> l = new ArrayList<>();
    for (TurmaEmAula t : turmas.visiveis(VER, quem))
      for (LocalDate d = de; !d.isAfter(ate); d = d.plusDays(1)) {
        Plano p = gravados.get(new Chave(t.id(), d));
        if (p != null || agenda.temAula(t, d)) l.add(resumo(t, d, p, nomes, quem));
      }
    l.sort(
        Comparator.comparing(AulaPlanejada::data)
            .thenComparing(AulaPlanejada::inicio)
            .thenComparing(AulaPlanejada::turma, Collator.getInstance(Locale.of("pt", "BR"))));
    return l;
  }

  /** O professor recebe as aulas que ele pode planejar; quem alcança todas, as de todos. */
  @Transactional(readOnly = true)
  public Pendencias pendencias(UsuarioAtual quem) {
    int dias = configuracoes.regras().diasPlanejamento();
    LocalDate hoje = Datas.hoje();
    boolean todas = quem.permissoes().get(VER) == Alcance.TODOS;
    Map<String, Falta> faltam = new LinkedHashMap<>();
    for (AulaPlanejada a : entre(hoje, hoje.plusDays(dias - 1L), quem))
      if (a.situacao.equals("FALTA") && (todas || a.podePlanejar))
        faltam
            .computeIfAbsent(
                a.turmaId + " " + a.professor,
                x ->
                    new Falta(
                        a.turmaId,
                        a.turma,
                        a.emoji,
                        a.professor,
                        new ArrayList<>(),
                        a.podePlanejar))
            .datas
            .add(a.data);
    Map<Long, TurmaEmAula> porId =
        turmas.visiveis(VER, quem).stream()
            .collect(Collectors.toMap(TurmaEmAula::id, Function.identity()));
    Map<Long, String> nomes = nomes();
    return new Pendencias(
        dias,
        List.copyOf(faltam.values()),
        // Depois da aula, o pedido de ajuste deixa de ser cobrado.
        planos
            .findBySituacaoAndDataGreaterThanEqualOrderByData(
                Plano.Situacao.AJUSTE_SOLICITADO, hoje)
            .stream()
            .filter(p -> porId.containsKey(p.turmaId()))
            .map(p -> resumo(porId.get(p.turmaId()), p.data(), p, nomes, quem))
            .filter(a -> todas || a.podePlanejar)
            .toList());
  }

  /** Quantas aulas dos próximos dias estão sem plano, por quem vai dar a aula. */
  @Transactional(readOnly = true)
  public Map<Long, Integer> semPlano(UsuarioAtual quem) {
    LocalDate hoje = Datas.hoje();
    LocalDate ate = hoje.plusDays(configuracoes.regras().diasPlanejamento() - 1L);
    Agenda agenda = agendas.entre(hoje, ate);
    Set<Chave> gravados =
        planos.findByDataBetween(hoje, ate).stream()
            .map(p -> new Chave(p.turmaId(), p.data()))
            .collect(Collectors.toSet());
    Map<Long, Integer> n = new HashMap<>();
    for (TurmaEmAula t : turmas.visiveis(VER, quem))
      for (LocalDate d = hoje; !d.isAfter(ate); d = d.plusDays(1))
        if (!gravados.contains(new Chave(t.id(), d)) && agenda.temAula(t, d))
          n.merge(t.quemDeu(d), 1, Integer::sum);
    return n;
  }

  @Transactional(readOnly = true)
  public PlanoDaAula ver(long turmaId, String data, UsuarioAtual quem) {
    TurmaEmAula t = turma(turmaId, quem);
    return montar(t, dia(t, data), quem);
  }

  public PlanoDaAula gravar(
      long turmaId, String texto, Plano.Dados d, int vistos, UsuarioAtual quem) {
    fila.entrar();
    TurmaEmAula t = turma(turmaId, quem);
    LocalDate data = dia(t, texto);
    if (!t.ativa()) throw new Falha(409, "turma_encerrada");
    if (!t.alcanca("planejamento:editar", data, quem)) throw new Falha(403, "sem_permissao");
    Plano.Dados limpo =
        new Plano.Dados(
            d.conteudo().strip(),
            d.objetivos().strip(),
            d.atividades().strip(),
            d.material().strip());
    Falha.exigir(!limpo.conteudo().isEmpty());
    var atual = planos.findByTurmaIdAndData(turmaId, data);
    if (atual.isEmpty()) planos.save(new Plano(turmaId, data, limpo, quem.nome()));
    else if (!atual.get().editar(limpo, vistos, quem.nome())) throw new Falha(409, "plano_igual");
    planos.flush();
    avisos.darBaixa(AulasSemPlano.chave(turmaId, data));
    return montar(t, data, quem);
  }

  public PlanoDaAula comentar(
      long turmaId, String dia, String texto, boolean pedeAjuste, UsuarioAtual quem) {
    fila.entrar();
    TurmaEmAula t = turma(turmaId, quem);
    LocalDate data = dia(t, dia);
    if (!t.ativa()) throw new Falha(409, "turma_encerrada");
    Plano p =
        planos.findByTurmaIdAndData(turmaId, data).orElseThrow(() -> new Falha(409, "sem_plano"));
    Falha.exigir(!texto.isBlank());
    p.comentar(texto.strip(), pedeAjuste, quem.nome());
    planos.flush();
    List<Long> professores = new ArrayList<>(List.of(t.professorId()));
    t.substitutoEm(data).ifPresent(s -> professores.add(s.id()));
    avisos.aEquipe(
        professores,
        new Aviso(
            Aviso.Tipo.PLANEJAMENTO,
            pedeAjuste ? "PLANO_AJUSTE" : "PLANO_COMENTARIO",
            Map.of("turma", t.nome(), "data", dia),
            "/planejamento/" + turmaId + "/" + dia),
        quem);
    return montar(t, data, quem);
  }

  private TurmaEmAula turma(long id, UsuarioAtual quem) {
    return turmas.visivel(id, VER, quem).orElseThrow(Falha::naoEncontrado);
  }

  private LocalDate dia(TurmaEmAula t, String texto) {
    if (!Datas.valida(texto)) throw Falha.naoEncontrado();
    LocalDate d = Datas.ler(texto);
    if (!agendas.entre(d, d).letivo(d) && planos.findByTurmaIdAndData(t.id(), d).isEmpty())
      throw Falha.naoEncontrado();
    return d;
  }

  private Map<Long, String> nomes() {
    return equipe.todas().stream().collect(Collectors.toMap(Pessoa::id, Pessoa::nome));
  }

  private PlanoDaAula montar(TurmaEmAula t, LocalDate data, UsuarioAtual quem) {
    Plano p = planos.findByTurmaIdAndData(t.id(), data).orElse(null);
    Agenda agenda = agendas.entre(data, data.plusDays(DIAS_A_FRENTE));
    return new PlanoDaAula(
        resumo(t, data, p, nomes(), quem),
        p == null
            ? null
            : new PlanoVisto(
                p.dados(), p.situacao(), p.por(), p.em(), p.comentarios(), p.edicoes()),
        t.ativa() && quem.pode("planejamento:comentar"),
        aulas.dada(t.id(), data),
        data.plusDays(1)
            .datesUntil(data.plusDays(DIAS_A_FRENTE + 1L))
            .filter(d -> agenda.temAula(t, d))
            .findFirst()
            .orElse(null));
  }

  private static AulaPlanejada resumo(
      TurmaEmAula t, LocalDate data, Plano p, Map<Long, String> nomes, UsuarioAtual quem) {
    List<Horario> horarios =
        t.aulasEm(data).stream().sorted(Comparator.comparing(Horario::inicio)).toList();
    var livro = t.livroEm(data);
    return new AulaPlanejada(
        t.id(),
        t.nome(),
        t.emoji(),
        livro.nome(),
        nomes.get(t.quemDeu(data)),
        data,
        horarios.isEmpty() ? "" : horarios.getFirst().inicio(),
        horarios.isEmpty() ? "" : horarios.getLast().fim(),
        p == null ? "FALTA" : p.situacao().name(),
        t.alcanca("planejamento:editar", data, quem));
  }
}
