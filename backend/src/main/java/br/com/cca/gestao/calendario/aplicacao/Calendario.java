package br.com.cca.gestao.calendario.aplicacao;

import br.com.cca.gestao.anoletivo.aplicacao.AnosLetivos;
import br.com.cca.gestao.arquivos.aplicacao.Anexos;
import br.com.cca.gestao.arquivos.aplicacao.DonoDeAnexos;
import br.com.cca.gestao.calendario.dominio.Evento;
import br.com.cca.gestao.calendario.infra.EventoRepository;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.auditoria.CampoAuditado;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import java.text.Collator;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Eventos da escola e das turmas. */
@Service
@Transactional
public class Calendario implements DonoDeAnexos {
  private static final String TIPO = "evento";
  private static final int MAX_DIAS = 400;

  public record TurmaDoEvento(long id, String nome, String emoji, String idioma) {}

  /**
   * @param id {@code null} no que não é evento: início e fim do ano letivo e Thematic Class
   * @param geral da escola toda; senão, {@code turmas} traz as que a pessoa pode ver
   */
  public record Visto(
      Long id,
      String tipo,
      String titulo,
      String descricao,
      LocalDate inicio,
      LocalDate fim,
      String horaInicio,
      String horaFim,
      boolean geral,
      List<TurmaDoEvento> turmas,
      List<Anexos.Anexo> anexos,
      String por,
      Instant em) {}

  private final EventoRepository eventos;
  private final LeituraDeTurmas turmas;
  private final TurmasEmAula todas;
  private final AnosLetivos anos;
  private final Auditoria auditoria;
  private final Avisos avisos;
  private final Anexos anexos;
  private final DiasMarcados marcados;

  Calendario(
      EventoRepository eventos,
      LeituraDeTurmas turmas,
      TurmasEmAula todas,
      AnosLetivos anos,
      Auditoria auditoria,
      Avisos avisos,
      Anexos anexos,
      DiasMarcados marcados) {
    this.marcados = marcados;
    this.anexos = anexos;
    this.avisos = avisos;
    this.eventos = eventos;
    this.turmas = turmas;
    this.todas = todas;
    this.anos = anos;
    this.auditoria = auditoria;
  }

  @Transactional(readOnly = true)
  public List<Visto> entre(LocalDate de, LocalDate ate, UsuarioAtual quem) {
    Falha.exigir(!ate.isBefore(de) && ate.isBefore(de.plusDays(MAX_DIAS)));
    Map<Long, TurmaDoEvento> visiveis = visiveis(quem);
    List<Visto> l = new ArrayList<>();
    for (var a : anos.listar()) {
      if (dentro(a.inicio(), de, ate)) l.add(doAno("INICIO_ANO", a.ano(), a.inicio()));
      if (dentro(a.fim(), de, ate)) l.add(doAno("FIM_ANO", a.ano(), a.fim()));
    }
    List<Evento> achados =
        eventos.entre(de, ate).stream().filter(e -> alcanca(e, visiveis)).toList();
    var arquivos = anexos.de(TIPO, achados.stream().map(Evento::id).toList());
    achados.stream()
        .map(e -> visto(e, visiveis, arquivos.getOrDefault(e.id(), List.of())))
        .forEach(l::add);
    for (var m : marcados.entre(de, ate, visiveis.keySet()))
      l.add(
          new Visto(
              null,
              m.tipo(),
              m.titulo(),
              "",
              m.data(),
              m.data(),
              "",
              "",
              false,
              m.turmaIds().stream().map(visiveis::get).toList(),
              List.of(),
              m.por(),
              m.em()));
    l.sort(
        Comparator.comparing(Visto::inicio)
            .thenComparing(Visto::horaInicio)
            .thenComparing(Visto::titulo, Collator.getInstance(Locale.of("pt", "BR"))));
    return l;
  }

  @Transactional(readOnly = true)
  public Visto ver(long id, UsuarioAtual quem) {
    Map<Long, TurmaDoEvento> visiveis = visiveis(quem);
    return visto(achar(id, visiveis), visiveis);
  }

  /**
   * @param anexoIds {@code null} é sem anexos; ao alterar, deixa os que já tem
   */
  public Visto criar(Evento.Dados d, List<Long> anexoIds, UsuarioAtual quem) {
    Evento e = eventos.saveAndFlush(new Evento(conferir(d, Set.of()), quem.nome()));
    anexos.ligar(e.registro(), anexoIds, quem);
    avisos.haNovidade();
    return visto(e, visiveis(quem));
  }

  public Visto alterar(long id, Evento.Dados d, List<Long> anexoIds, UsuarioAtual quem) {
    Map<Long, TurmaDoEvento> visiveis = visiveis(quem);
    Evento e = achar(id, visiveis);
    Set<Long> antes = e.dados().turmaIds();
    e.mudar(conferir(d, antes), quem.nome());
    eventos.flush();
    anexos.ligar(e.registro(), anexoIds, quem);
    if (!antes.equals(d.turmaIds()))
      auditoria.registrar(
          Auditoria.Acao.ALTEROU,
          e.registro(),
          List.of(new CampoAuditado("turmaIds", nomes(antes), nomes(d.turmaIds()), null)));
    avisos.haNovidade();
    return visto(e, visiveis);
  }

  public void excluir(long id, UsuarioAtual quem) {
    Evento e = achar(id, visiveis(quem));
    e.excluir(quem.nome());
    eventos.flush();
    avisos.retirar(EventosProximos.chave(id));
    avisos.haNovidade();
    auditoria.registrar(Auditoria.Acao.EXCLUIU, e.registro(), List.of());
  }

  private static boolean dentro(LocalDate dia, LocalDate de, LocalDate ate) {
    return !dia.isBefore(de) && !dia.isAfter(ate);
  }

  private static Visto doAno(String tipo, int ano, LocalDate dia) {
    return new Visto(
        null,
        tipo,
        String.valueOf(ano),
        "",
        dia,
        dia,
        "",
        "",
        true,
        List.of(),
        List.of(),
        "",
        null);
  }

  private Map<Long, TurmaDoEvento> visiveis(UsuarioAtual quem) {
    return turmas.listar(quem).stream()
        .collect(
            Collectors.toMap(
                LeituraDeTurmas.Resumo::id,
                t -> new TurmaDoEvento(t.id(), t.nome(), t.emoji(), t.idioma())));
  }

  /** Os gerais e os das turmas ao alcance da pessoa. */
  private static boolean alcanca(Evento e, Map<Long, TurmaDoEvento> visiveis) {
    Set<Long> t = e.dados().turmaIds();
    return t.isEmpty() || t.stream().anyMatch(visiveis::containsKey);
  }

  private Evento achar(long id, Map<Long, TurmaDoEvento> visiveis) {
    return eventos.achar(id).filter(e -> alcanca(e, visiveis)).orElseThrow(Falha::naoEncontrado);
  }

  /** O anexo abre para quem vê o evento. */
  @Override
  @Transactional(readOnly = true)
  public boolean abre(long id, UsuarioAtual quem) {
    return quem.pode("calendario:ver")
        && eventos.achar(id).filter(e -> alcanca(e, visiveis(quem))).isPresent();
  }

  @Override
  public String tipo() {
    return TIPO;
  }

  private Visto visto(Evento e, Map<Long, TurmaDoEvento> visiveis) {
    return visto(e, visiveis, anexos.de(TIPO, e.id()));
  }

  private static Visto visto(
      Evento e, Map<Long, TurmaDoEvento> visiveis, List<Anexos.Anexo> anexos) {
    Evento.Dados d = e.dados();
    return new Visto(
        e.id(),
        d.tipo().name(),
        d.titulo(),
        d.descricao(),
        d.inicio(),
        d.fim(),
        d.horaInicio(),
        d.horaFim(),
        d.turmaIds().isEmpty(),
        d.turmaIds().stream().sorted().filter(visiveis::containsKey).map(visiveis::get).toList(),
        anexos,
        e.por(),
        e.em());
  }

  private String nomes(Set<Long> ids) {
    if (ids.isEmpty()) return null;
    return todas.todas().stream()
        .filter(t -> ids.contains(t.id()))
        .map(TurmaEmAula::nome)
        .collect(Collectors.joining(", "));
  }

  private Evento.Dados conferir(Evento.Dados e, Set<Long> jaTinha) {
    Evento.Dados d =
        new Evento.Dados(
            e.tipo(),
            e.titulo().strip(),
            e.descricao().strip(),
            e.inicio(),
            e.fim(),
            e.horaInicio(),
            e.horaFim(),
            e.turmaIds());
    Falha.exigir(!d.titulo().isEmpty() && !d.fim().isBefore(d.inicio()));
    Falha.exigir(d.fim().isBefore(d.inicio().plusDays(MAX_DIAS)));
    // Feriado e recesso são sempre de dia inteiro.
    boolean inteiro = d.horaInicio().isEmpty() && d.horaFim().isEmpty();
    if (!inteiro)
      Falha.exigir(
          !d.horaInicio().isEmpty()
              && !d.horaFim().isEmpty()
              && !d.tipo().semAula()
              && (d.fim().isAfter(d.inicio()) || d.horaFim().compareTo(d.horaInicio()) > 0));
    if (!d.turmaIds().isEmpty()) {
      Map<Long, TurmaEmAula> porId =
          todas.todas().stream().collect(Collectors.toMap(TurmaEmAula::id, Function.identity()));
      for (long id : d.turmaIds())
        Falha.exigir(porId.containsKey(id) && (porId.get(id).ativa() || jaTinha.contains(id)));
    }
    return d;
  }
}
