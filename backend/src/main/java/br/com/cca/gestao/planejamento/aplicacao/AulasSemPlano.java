package br.com.cca.gestao.planejamento.aplicacao;

import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.avisos.AvisosDoDia;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * Cobra a aula de hoje ou de amanhã sem planejamento, só de quem planeja as próprias turmas.
 * Coordenação e direção acompanham pelo quadro de pendências.
 */
@Component
class AulasSemPlano implements AvisosDoDia {
  private static final String CHAVE = "falta-plano:";

  private record Aula(long turmaId, String turma, LocalDate data) {
    String chave() {
      return AulasSemPlano.chave(turmaId, data);
    }
  }

  private final Planejamento planejamento;
  private final Avisos avisos;

  AulasSemPlano(Planejamento planejamento, Avisos avisos) {
    this.planejamento = planejamento;
    this.avisos = avisos;
  }

  @Override
  public boolean pesado() {
    return true;
  }

  @Override
  public List<Aviso> novos(UsuarioAtual quem, Set<String> ja) {
    if (quem.permissoes().get("planejamento:editar") != Alcance.PROPRIAS_TURMAS) return List.of();
    LocalDate amanha = Datas.hoje().plusDays(1);
    List<Aula> faltam =
        planejamento.pendencias(quem).faltam().stream()
            .filter(Planejamento.Falta::podePlanejar)
            .flatMap(f -> f.datas().stream().map(d -> new Aula(f.turmaId(), f.turma(), d)))
            .filter(a -> !a.data.isAfter(amanha))
            .toList();
    Set<String> abertas = faltam.stream().map(Aula::chave).collect(Collectors.toSet());
    // A aula passou, virou feriado ou não é mais dela.
    ja.stream()
        .filter(c -> c.startsWith(CHAVE) && !abertas.contains(c))
        .forEach(c -> avisos.darBaixa(c, quem));
    return faltam.stream()
        .filter(a -> !ja.contains(a.chave()))
        .map(a ->
            new Aviso(
                Aviso.Tipo.PLANEJAMENTO,
                "SEM_PLANO",
                Map.of("turma", a.turma, "data", a.data.toString()),
                "/planejamento/" + a.turmaId + "/" + a.data,
                a.chave()))
        .toList();
  }

  static String chave(long turmaId, LocalDate data) {
    return CHAVE + turmaId + ":" + data;
  }
}
