package br.com.cca.gestao.avaliacoes.aplicacao;

import br.com.cca.gestao.avaliacoes.infra.AvaliacaoRepository;
import br.com.cca.gestao.avaliacoes.infra.Notas;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.frequencia.aplicacao.AulasNosLivros;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas.Origem;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Component;

/** Monta o {@link Quadro} de uma ou de várias turmas, com o mesmo número de consultas. */
@Component
class Quadros {
  private final AvaliacaoRepository avaliacoes;
  private final Notas notas;
  private final Catalogo catalogo;
  private final LivrosDasTurmas livros;
  private final AulasNosLivros aulas;

  Quadros(
      AvaliacaoRepository avaliacoes,
      Notas notas,
      Catalogo catalogo,
      LivrosDasTurmas livros,
      AulasNosLivros aulas) {
    this.avaliacoes = avaliacoes;
    this.notas = notas;
    this.catalogo = catalogo;
    this.livros = livros;
    this.aulas = aulas;
  }

  Quadro de(Collection<TurmaNoLivro> l) {
    Set<Long> alunos =
        l.stream()
            .flatMap(t -> t.passagens().stream())
            .map(TurmaNoLivro.NoLivro::alunoId)
            .collect(Collectors.toSet());
    Map<Long, List<Origem>> origens = livros.origens(alunos);
    Set<Long> turmas =
        Stream.concat(
                l.stream().map(TurmaNoLivro::turmaId),
                origens.values().stream().flatMap(List::stream).map(Origem::turmaId))
            .collect(Collectors.toSet());
    return new Quadro(
        catalogo.regras(
            l.stream()
                .map(TurmaNoLivro::esquemaId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet())),
        avaliacoes.findByTurmaIdInOrderById(turmas),
        notas.das(turmas),
        notas.divisoes(turmas),
        origens,
        aulas.ler(turmas));
  }

  Quadro de(TurmaNoLivro t) {
    return de(List.of(t));
  }
}
