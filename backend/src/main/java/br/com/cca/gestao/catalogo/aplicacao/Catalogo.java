package br.com.cca.gestao.catalogo.aplicacao;

import br.com.cca.gestao.catalogo.dominio.EsquemaAvaliacao;
import br.com.cca.gestao.catalogo.dominio.Livro;
import br.com.cca.gestao.catalogo.infra.EsquemaRepository;
import br.com.cca.gestao.catalogo.infra.IdiomaRepository;
import br.com.cca.gestao.catalogo.infra.LivroRepository;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Porta do catálogo para os demais módulos. */
@Service
@Transactional(readOnly = true)
public class Catalogo {
  public record LivroResumo(
      long id,
      String nome,
      long idiomaId,
      String idioma,
      String nivel,
      boolean disponivel,
      Integer paginas) {}

  public record IdiomaResumo(long id, String nome, List<String> niveis) {}

  private final IdiomaRepository idiomas;
  private final LivroRepository livros;
  private final EsquemaRepository esquemas;

  Catalogo(IdiomaRepository idiomas, LivroRepository livros, EsquemaRepository esquemas) {
    this.esquemas = esquemas;
    this.idiomas = idiomas;
    this.livros = livros;
  }

  public Map<Long, LivroResumo> livros() {
    return livros.findAllByOrderById().stream()
        .map(Catalogo::resumo)
        .collect(Collectors.toMap(LivroResumo::id, Function.identity()));
  }

  /** Inclui os que a escola deixou de ensinar: há quem já os estude. */
  public List<IdiomaResumo> idiomas() {
    return idiomas.findAll().stream()
        .map(i -> new IdiomaResumo(i.id(), i.nome(), i.niveis()))
        .toList();
  }

  /** A avaliação que uma turma nova do livro passa a usar. */
  public Optional<Long> avaliacaoEmUso(long livroId) {
    return esquemas
        .findByLivroIdAndSituacao(livroId, EsquemaAvaliacao.Situacao.ATIVO)
        .map(EsquemaAvaliacao::id);
  }

  /** As provas de uma versão da avaliação, pelas unidades de cada uma. */
  public List<String> provas(long esquemaId) {
    return esquemas.findById(esquemaId).orElseThrow().avaliacao().nomesDasProvas();
  }

  /**
   * @param contaTarefas há critério cuja nota sai das tarefas de casa
   */
  public record AvaliacaoResumo(int unidades, boolean contaTarefas) {}

  public Map<Long, AvaliacaoResumo> avaliacoes(Collection<Long> esquemas) {
    return this.esquemas.findAllById(esquemas).stream()
        .collect(
            Collectors.toMap(
                EsquemaAvaliacao::id,
                e ->
                    new AvaliacaoResumo(
                        e.avaliacao().unidades(),
                        e.avaliacao().criterios().stream().anyMatch(c -> c.tarefas()))));
  }

  private static LivroResumo resumo(Livro l) {
    Livro.Dados d = l.dados();
    return new LivroResumo(
        l.id(),
        d.nome(),
        d.idioma().id(),
        d.idioma().nome(),
        d.nivel(),
        d.disponivel(),
        d.paginas());
  }
}
