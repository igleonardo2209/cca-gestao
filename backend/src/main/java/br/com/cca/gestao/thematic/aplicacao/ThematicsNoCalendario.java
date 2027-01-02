package br.com.cca.gestao.thematic.aplicacao;

import br.com.cca.gestao.calendario.aplicacao.DiasMarcados;
import br.com.cca.gestao.thematic.dominio.Thematic;
import br.com.cca.gestao.thematic.infra.ThematicRepository;
import java.time.LocalDate;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Turmas com o mesmo tema no mesmo dia aparecem juntas no calendário. */
@Component
@Transactional(readOnly = true)
class ThematicsNoCalendario implements DiasMarcados {
  private final ThematicRepository thematics;

  ThematicsNoCalendario(ThematicRepository thematics) {
    this.thematics = thematics;
  }

  @Override
  public List<Marcado> entre(LocalDate de, LocalDate ate, Collection<Long> turmas) {
    if (turmas.isEmpty()) return List.of();
    Map<List<Object>, List<Thematic>> dias =
        thematics.findByTurmaIdInAndDataBetweenOrderByDataAscIdAsc(turmas, de, ate).stream()
            .collect(
                Collectors.groupingBy(
                    x -> List.of(x.dados().data(), x.dados().tema()),
                    LinkedHashMap::new,
                    Collectors.toList()));
    return dias.values().stream()
        .map(l -> {
          Thematic x = l.getFirst();
          return new Marcado(
              "THEMATIC",
              x.dados().tema(),
              x.dados().data(),
              l.stream().map(Thematic::turmaId).toList(),
              x.por(),
              x.em());
        })
        .toList();
  }
}
