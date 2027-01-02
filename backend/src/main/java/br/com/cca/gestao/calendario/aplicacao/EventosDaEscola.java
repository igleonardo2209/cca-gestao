package br.com.cca.gestao.calendario.aplicacao;

import br.com.cca.gestao.calendario.dominio.Evento;
import br.com.cca.gestao.calendario.dominio.Evento.Tipo;
import br.com.cca.gestao.calendario.infra.EventoRepository;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** O calendário que a escola imprime e entrega às famílias. */
@Service
public class EventosDaEscola {
  /** Assunto da equipe. */
  private static final List<Tipo> INTERNOS = List.of(Tipo.REUNIAO_PEDAGOGICA, Tipo.PRAZO);

  /**
   * @param tipo a cor na folha: fe, re, tc ou ev
   */
  public record Folha(String tipo, String nome, LocalDate inicio, LocalDate fim) {}

  private final EventoRepository eventos;

  EventosDaEscola(EventoRepository eventos) {
    this.eventos = eventos;
  }

  /** Só os da escola inteira. */
  @Transactional(readOnly = true)
  public List<Folha> paraImprimir() {
    return eventos.daEscola(INTERNOS).stream()
        .map(Evento::dados)
        .map(d -> new Folha(cor(d.tipo()), d.titulo(), d.inicio(), d.fim()))
        .toList();
  }

  private static String cor(Tipo t) {
    return switch (t) {
      case FERIADO -> "fe";
      case RECESSO -> "re";
      case THEMATIC -> "tc";
      default -> "ev";
    };
  }
}
