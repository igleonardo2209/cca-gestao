package br.com.cca.gestao.catalogo.aplicacao;

import br.com.cca.gestao.catalogo.dominio.Avaliacao;
import br.com.cca.gestao.catalogo.dominio.EsquemaAvaliacao;
import br.com.cca.gestao.catalogo.dominio.Livro;
import br.com.cca.gestao.catalogo.infra.EsquemaRepository;
import br.com.cca.gestao.catalogo.infra.IdiomaRepository;
import br.com.cca.gestao.catalogo.infra.LivroRepository;
import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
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
      Integer paginas,
      Long proximoId,
      boolean infantil) {
    /** O que ocupa o lugar do livro na turma que ainda não escolheu o seu. */
    public boolean aDefinir() {
      return nome.equals(A_DEFINIR);
    }

    /**
     * Quem está nele está se formando. Do infantil, a turma ainda pode seguir para outra coleção.
     */
    public boolean ultimoDoCurso() {
      return proximoId == null && !infantil && !aDefinir();
    }
  }

  public static final String A_DEFINIR = "Livro a definir";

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

  /** Na ordem da escola. Inclui os que ela deixou de ensinar: há quem já os estude. */
  public List<IdiomaResumo> idiomas() {
    return idiomas.findAllByOrderByOrdem().stream()
        .map(i -> new IdiomaResumo(i.id(), i.nome(), i.niveis()))
        .toList();
  }

  /** A avaliação que uma turma nova do livro passa a usar. */
  public Optional<Long> avaliacaoEmUso(long livroId) {
    return esquemas
        .findByLivroIdAndSituacao(livroId, EsquemaAvaliacao.Situacao.ATIVO)
        .map(EsquemaAvaliacao::id);
  }

  /** As provas que cada livro tem hoje; vazio no que é avaliado sem prova. */
  public Map<Long, List<String>> provasEmUso() {
    return esquemas.findBySituacao(EsquemaAvaliacao.Situacao.ATIVO).stream()
        .collect(
            Collectors.toMap(
                EsquemaAvaliacao::livroId,
                e -> e.avaliacao().temProva() ? e.avaliacao().nomesDasProvas() : List.of()));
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

  /**
   * @param pontos {@code null} enquanto o professor não divide
   * @param livre o professor divide, em cada turma, o que sobra da prova
   */
  public record CriterioDaProva(
      String nome, BigDecimal pontos, BigDecimal minimo, boolean livre, boolean tarefas) {}

  /**
   * As regras de nota de uma versão da avaliação.
   *
   * @param provas pelas unidades de cada uma
   * @param criterios por prova, na ordem do boletim
   * @param porProva cada prova tem os próprios valores
   */
  public record Regras(
      BigDecimal mediaMinima,
      List<String> provas,
      List<List<CriterioDaProva>> criterios,
      boolean porProva) {}

  public Map<Long, Regras> regras(Collection<Long> esquemas) {
    return this.esquemas.findAllById(esquemas).stream()
        .collect(Collectors.toMap(EsquemaAvaliacao::id, e -> regras(e.avaliacao())));
  }

  private static Regras regras(Avaliacao a) {
    return new Regras(
        a.mediaMinima(),
        a.nomesDasProvas(),
        IntStream.range(0, a.provas())
            .mapToObj(p ->
                IntStream.range(0, a.criterios().size())
                    .mapToObj(i -> {
                      var c = a.criterios().get(i);
                      var v = a.porProva() == null ? null : a.porProva().get(p).get(i);
                      return new CriterioDaProva(
                          c.nome(),
                          v == null ? c.pontos() : v.pontos(),
                          v == null ? c.minimo() : v.minimo(),
                          c.livre(),
                          c.tarefas());
                    })
                    .toList())
            .toList(),
        a.porProva() != null);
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
        d.paginas(),
        l.proximoId(),
        d.publico() == Livro.Publico.INFANTIL);
  }
}
