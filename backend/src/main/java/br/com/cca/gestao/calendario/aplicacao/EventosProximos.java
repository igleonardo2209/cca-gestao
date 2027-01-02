package br.com.cca.gestao.calendario.aplicacao;

import br.com.cca.gestao.calendario.infra.EventoRepository;
import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.AvisosDoDia;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Component;

/** Lembra a pessoa dos eventos que começam hoje ou amanhã. */
@Component
class EventosProximos implements AvisosDoDia {
  private final EventoRepository eventos;
  private final Calendario calendario;

  EventosProximos(EventoRepository eventos, Calendario calendario) {
    this.eventos = eventos;
    this.calendario = calendario;
  }

  @Override
  public List<Aviso> novos(UsuarioAtual quem, Set<String> ja) {
    if (!quem.pode("calendario:ver")) return List.of();
    LocalDate hoje = Datas.hoje();
    LocalDate amanha = hoje.plusDays(1);
    // Só confere as turmas da pessoa quando há algo novo.
    boolean algum =
        eventos.entre(hoje, amanha).stream()
            .anyMatch(e ->
                !e.dados().inicio().isBefore(hoje)
                    && !ja.contains(chaveDoDia(e.id(), e.dados().inicio())));
    if (!algum) return List.of();
    return calendario.entre(hoje, amanha, quem).stream()
        .filter(e -> e.id() != null && !e.inicio().isBefore(hoje))
        .filter(e -> !ja.contains(chaveDoDia(e.id(), e.inicio())))
        .map(e ->
            new Aviso(
                Aviso.Tipo.EVENTO,
                e.horaInicio().isEmpty() ? "EVENTO" : "EVENTO_HORA",
                Map.of("titulo", e.titulo(), "data", e.inicio().toString(), "hora", e.horaInicio()),
                "/calendario/evento/" + e.id(),
                chave(e.id()),
                chaveDoDia(e.id(), e.inicio())))
        .toList();
  }

  static String chave(long id) {
    return "evento:" + id;
  }

  /** A data entra na chave: evento remarcado avisa de novo. */
  private static String chaveDoDia(long id, LocalDate inicio) {
    return chave(id) + ":" + inicio;
  }
}
