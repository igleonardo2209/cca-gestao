package br.com.cca.gestao.frequencia.aplicacao;

import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import br.com.cca.gestao.frequencia.infra.Contagens;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Porta das aulas para os relatórios: a escola toda em um período. Quem chama confere o alcance.
 */
@Service
@Transactional(readOnly = true)
public class AulasNosRelatorios {
  public record AulaDada(
      long turmaId, int ciclo, LocalDate data, long presencas, long faltas, long justificadas) {}

  /**
   * @param situacao AUSENTE, JUSTIFICADO ou REPOSTA
   */
  public record Falta(
      long turmaId,
      int ciclo,
      LocalDate data,
      long alunoId,
      String situacao,
      String justificativa) {}

  private final Contagens contagens;
  private final Configuracoes configuracoes;

  AulasNosRelatorios(Contagens contagens, Configuracoes configuracoes) {
    this.contagens = contagens;
    this.configuracoes = configuracoes;
  }

  /** Por aluno e, dentro dele, por idioma. Só quem teve aula no período. */
  public Map<Long, Map<Long, Totais>> porAluno(LocalDate de, LocalDate ate) {
    int limite = configuracoes.regras().alertaFrequencia();
    Map<Long, Map<Long, Totais>> m = new HashMap<>();
    contagens
        .porAluno(de, ate)
        .forEach((x, c) ->
            m.computeIfAbsent(x.alunoId(), k -> new HashMap<>())
                .put(x.idiomaId(), Totais.de(c, limite)));
    return m;
  }

  public List<AulaDada> dadas(LocalDate de, LocalDate ate) {
    return contagens.aulas(de, ate).stream()
        .map(a ->
            new AulaDada(
                a.turmaId(), a.ciclo(), a.data(), a.presencas(), a.faltas(), a.justificadas()))
        .toList();
  }

  /** Da mais nova para a mais antiga. */
  public List<Falta> faltas(LocalDate de, LocalDate ate) {
    return contagens.faltas(de, ate).stream()
        .map(f ->
            new Falta(
                f.turmaId(), f.ciclo(), f.data(), f.alunoId(), f.situacao(), f.justificativa()))
        .toList();
  }
}
