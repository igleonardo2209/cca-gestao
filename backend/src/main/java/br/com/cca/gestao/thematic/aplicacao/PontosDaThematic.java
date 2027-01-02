package br.com.cca.gestao.thematic.aplicacao;

import br.com.cca.gestao.avaliacoes.aplicacao.NotasDaThematic;
import br.com.cca.gestao.champions.aplicacao.PontosAutomaticos;
import br.com.cca.gestao.champions.aplicacao.ValoresDosPontos.Origem;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.thematic.dominio.Thematic;
import br.com.cca.gestao.thematic.infra.ThematicRepository;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Quem apresentou dá pontos à turma, uma vez por Thematic Class, no dia dela. */
@Component
class PontosDaThematic implements PontosAutomaticos {
  private final ThematicRepository thematics;
  private final TurmasEmAula turmas;
  private final LivrosDasTurmas livros;
  private final NotasDaThematic notas;

  PontosDaThematic(
      ThematicRepository thematics,
      TurmasEmAula turmas,
      LivrosDasTurmas livros,
      NotasDaThematic notas) {
    this.thematics = thematics;
    this.turmas = turmas;
    this.livros = livros;
    this.notas = notas;
  }

  @Override
  public Fonte fonte() {
    return Fonte.THEMATIC;
  }

  @Override
  public List<Ponto> todos() {
    return thematics.findByPontosNotNullOrderByDataAscIdAsc().stream()
        .map(x ->
            new Ponto(
                Origem.THEMATIC,
                x.id(),
                x.dados().data(),
                x.dados().tema(),
                x.turmaId(),
                x.quemApresentou(),
                x.pontos()))
        .toList();
  }

  @Override
  public Set<Long> abertosPara(UsuarioAtual quem) {
    if (!quem.pode(LeituraDasThematics.VER)) return Set.of();
    return thematics
        .findByTurmaIdIn(
            turmas.visiveis(LeituraDasThematics.VER, quem).stream().map(TurmaEmAula::id).toList())
        .stream()
        .map(Thematic::id)
        .collect(Collectors.toSet());
  }

  /** Sem livro com esta nota, a turma só pontua se alguém lançar à mão. */
  @Override
  public Set<Long> turmas(List<TurmaEmAula> l, LocalDate dia) {
    Map<Long, Integer> ciclos =
        l.stream().collect(Collectors.toMap(TurmaEmAula::id, t -> t.livroEm(dia).ciclo()));
    List<TurmaNoLivro> noDia =
        livros.das(ciclos.keySet()).stream()
            .filter(t -> t.ciclo() == ciclos.get(t.turmaId()))
            .toList();
    var unidades = notas.unidades(noDia, null);
    return noDia.stream()
        .filter(t -> !unidades.get(t.chave()).isEmpty())
        .map(TurmaNoLivro::turmaId)
        .collect(Collectors.toSet());
  }
}
