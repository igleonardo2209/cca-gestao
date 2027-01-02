package br.com.cca.gestao.avaliacoes.aplicacao;

import br.com.cca.gestao.avaliacoes.dominio.Fechamento;
import br.com.cca.gestao.avaliacoes.dominio.Fechamento.Etapa;
import br.com.cca.gestao.avaliacoes.infra.FechamentoRepository;
import br.com.cca.gestao.avaliacoes.infra.Notas;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.frequencia.aplicacao.TravaDasTarefas;
import br.com.cca.gestao.turmas.aplicacao.ProvasComecadas;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.BiPredicate;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Quando as notas de um livro podem mudar. Responde também às turmas e às tarefas de casa. */
@Component
@Transactional(readOnly = true)
class Trava implements TravaDasTarefas, ProvasComecadas {
  private final FechamentoRepository fechamentos;
  private final Notas notas;

  Trava(FechamentoRepository fechamentos, Notas notas) {
    this.fechamentos = fechamentos;
    this.notas = notas;
  }

  /** O livro que ninguém começou a fechar ainda não tem registro: volta um em branco. */
  Fechamento fechamento(long turmaId, int ciclo) {
    return fechamentos
        .findByTurmaIdAndCiclo(turmaId, ciclo)
        .orElseGet(() -> new Fechamento(turmaId, ciclo));
  }

  /** Os livros da lista que passam no filtro, com uma consulta só. */
  List<TurmaNoLivro> filtrar(List<TurmaNoLivro> l, BiPredicate<TurmaNoLivro, Fechamento> filtro) {
    Map<List<Long>, Fechamento> porLivro =
        fechamentos
            .findByTurmaIdIn(l.stream().map(TurmaNoLivro::turmaId).distinct().toList())
            .stream()
            .collect(
                Collectors.toMap(f -> List.of(f.turmaId(), (long) f.ciclo()), Function.identity()));
    return l.stream()
        .filter(t ->
            filtro.test(
                t,
                porLivro.getOrDefault(
                    List.of(t.turmaId(), (long) t.ciclo()),
                    new Fechamento(t.turmaId(), t.ciclo()))))
        .toList();
  }

  static boolean emAberto(TurmaNoLivro t, Fechamento f) {
    return t.emCurso() || f.reaberta();
  }

  /** Por que as notas não podem mudar agora; vazio quando podem. */
  Optional<Falha> motivo(TurmaNoLivro t, UsuarioAtual quem) {
    return motivo(fechamento(t.turmaId(), t.ciclo()), t.emCurso(), quem);
  }

  static Optional<Falha> motivo(Fechamento f, boolean emCurso, UsuarioAtual quem) {
    if (!emCurso && !f.reaberta()) return Optional.of(new Falha(409, "turma_encerrada"));
    if (f.etapa() != Etapa.ABERTA) return Optional.of(new Falha(409, "turma_finalizada"));
    if (f.reaberta() && !quem.pode("notas:reabrir"))
      return Optional.of(new Falha(403, "sem_permissao"));
    return Optional.empty();
  }

  @Override
  public boolean notasFechadas(long turmaId, int ciclo, boolean emCurso, UsuarioAtual quem) {
    return motivo(fechamento(turmaId, ciclo), emCurso, quem).isPresent();
  }

  @Override
  public int atual(long turmaId, int ciclo, List<String> provas) {
    List<String> comecadas = notas.comecadas(turmaId, ciclo, Datas.hoje());
    int atual = 1;
    for (int i = 0; i < provas.size(); i++) if (comecadas.contains(provas.get(i))) atual = i + 1;
    return atual;
  }
}
