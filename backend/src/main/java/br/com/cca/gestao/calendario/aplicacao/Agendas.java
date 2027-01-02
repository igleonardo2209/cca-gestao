package br.com.cca.gestao.calendario.aplicacao;

import br.com.cca.gestao.anoletivo.aplicacao.AnosLetivos;
import br.com.cca.gestao.calendario.dominio.Evento;
import br.com.cca.gestao.calendario.infra.EventoRepository;
import java.time.LocalDate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Porta do calendário para os demais módulos. */
@Service
@Transactional(readOnly = true)
public class Agendas {
  private final EventoRepository eventos;
  private final AnosLetivos anos;

  Agendas(EventoRepository eventos, AnosLetivos anos) {
    this.eventos = eventos;
    this.anos = anos;
  }

  public Agenda entre(LocalDate de, LocalDate ate) {
    return new Agenda(
        anos.listar(),
        eventos.entre(de, ate).stream()
            .map(Evento::dados)
            .filter(d -> d.tipo().semAula())
            .toList());
  }
}
