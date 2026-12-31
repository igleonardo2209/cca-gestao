package br.com.cca.gestao.frequencia.aplicacao;

import br.com.cca.gestao.compartilhado.valor.Paginas;
import br.com.cca.gestao.frequencia.infra.AulaRepository;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Porta das aulas para os demais módulos. */
@Service
@Transactional(readOnly = true)
public class AulasDadas {
  public record ComPaginas(long turmaId, int ciclo, LocalDate data, Paginas paginas) {}

  private final AulaRepository aulas;

  AulasDadas(AulaRepository aulas) {
    this.aulas = aulas;
  }

  public boolean dada(long turmaId, LocalDate dia) {
    return aulas.findByTurmaIdAndData(turmaId, dia).isPresent();
  }

  /**
   * As que registraram páginas do livro, da mais antiga para a mais nova.
   *
   * @param turmaId {@code null} para todas
   */
  public List<ComPaginas> comPaginas(Long turmaId) {
    return aulas.comPaginas(turmaId).stream()
        .map(a -> new ComPaginas(a.getTurmaId(), a.getCiclo(), a.getData(), a.getPaginas()))
        .toList();
  }
}
