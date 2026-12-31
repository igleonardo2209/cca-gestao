package br.com.cca.gestao.planejamento.aplicacao;

import br.com.cca.gestao.frequencia.aplicacao.PlanosDeAula;
import br.com.cca.gestao.planejamento.dominio.Plano;
import br.com.cca.gestao.planejamento.infra.PlanoRepository;
import java.time.LocalDate;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Transactional(readOnly = true)
class PlanosNasAulas implements PlanosDeAula {
  private final PlanoRepository planos;

  PlanosNasAulas(PlanoRepository planos) {
    this.planos = planos;
  }

  @Override
  public Optional<Planejado> de(long turmaId, LocalDate dia) {
    return planos
        .findByTurmaIdAndData(turmaId, dia)
        .map(Plano::dados)
        .map(d -> new Planejado(d.conteudo(), d.objetivos(), d.atividades(), d.material()));
  }

  @Override
  public Map<Long, Set<LocalDate>> entre(LocalDate de, LocalDate ate) {
    return planos.findByDataBetween(de, ate).stream()
        .collect(
            Collectors.groupingBy(
                Plano::turmaId, Collectors.mapping(Plano::data, Collectors.toSet())));
  }
}
