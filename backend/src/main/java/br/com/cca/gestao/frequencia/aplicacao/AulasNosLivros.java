package br.com.cca.gestao.frequencia.aplicacao;

import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import br.com.cca.gestao.frequencia.infra.Contagens;
import br.com.cca.gestao.frequencia.infra.Contagens.Conta;
import br.com.cca.gestao.frequencia.infra.Contagens.Entregas;
import br.com.cca.gestao.frequencia.infra.Contagens.NoLivro;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas.Origem;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.time.LocalDate;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Porta das aulas para as notas: presenças e tarefas de casa em cada livro. */
@Service
@Transactional(readOnly = true)
public class AulasNosLivros {
  /** Um livro de uma turma. */
  public record Livro(long turmaId, int ciclo) {}

  private final Contagens contagens;
  private final Configuracoes configuracoes;

  AulasNosLivros(Contagens contagens, Configuracoes configuracoes) {
    this.contagens = contagens;
    this.configuracoes = configuracoes;
  }

  /**
   * Os livros que contam para o aluno: o da turma e, se ele trocou de turma no meio do livro, os
   * das turmas de onde veio.
   *
   * @param origens pode ser {@code null}
   */
  public static List<Livro> doLivro(TurmaNoLivro t, List<Origem> origens) {
    return Stream.concat(
            Stream.of(new Livro(t.turmaId(), t.ciclo())),
            (origens == null ? List.<Origem>of() : origens)
                .stream()
                    .filter(o -> o.livroId() == t.livroId() && o.turmaId() != t.turmaId())
                    .map(o -> new Livro(o.turmaId(), o.ciclo())))
        .distinct()
        .toList();
  }

  /** As presenças do aluno no período, por idioma. Sem as dos idiomas em que não houve aula. */
  public Map<String, Totais> noPeriodo(long alunoId, LocalDate de, LocalDate ate) {
    int limite = configuracoes.regras().alertaFrequencia();
    Map<String, Totais> m = new LinkedHashMap<>();
    contagens.doAluno(alunoId, de, ate).forEach((idioma, c) -> m.put(idioma, Totais.de(c, limite)));
    return m;
  }

  /** Lido de uma vez: as telas de notas perguntam muitas vezes por aluno. */
  public Lidas ler(Collection<Long> turmas) {
    return new Lidas(
        contagens.porLivro(turmas),
        contagens.entregas(turmas).stream().collect(Collectors.groupingBy(Entregas::alunoId)),
        configuracoes.regras().alertaFrequencia());
  }

  public static final class Lidas {
    private final Map<NoLivro, Conta> presencas;
    private final Map<Long, List<Entregas>> entregas;
    private final int limite;

    private Lidas(Map<NoLivro, Conta> presencas, Map<Long, List<Entregas>> entregas, int limite) {
      this.presencas = presencas;
      this.entregas = entregas;
      this.limite = limite;
    }

    /** A soma dos livros: o da turma e os das turmas de onde o aluno veio. */
    public Totais frequencia(long alunoId, Collection<Livro> livros) {
      Conta soma =
          livros.stream()
              .map(l -> new NoLivro(l.turmaId, l.ciclo, alunoId))
              .distinct()
              .map(l -> presencas.getOrDefault(l, Conta.ZERO))
              .reduce(
                  Conta.ZERO,
                  (a, b) ->
                      new Conta(
                          a.presencas() + b.presencas(),
                          a.faltas() + b.faltas(),
                          a.justificadas() + b.justificadas()));
      return Totais.de(soma, limite);
    }

    /** Todas as conferidas; {@code null} quando ainda não houve nenhuma. */
    public ResumoTarefas tarefas(long alunoId, Collection<Livro> livros) {
      return somar(alunoId, livros, null);
    }

    /**
     * Só as das unidades de uma prova.
     *
     * @param unidades como "3-4" ou "5"
     */
    public ResumoTarefas tarefas(long alunoId, Collection<Livro> livros, String unidades) {
      return somar(alunoId, livros, unidades);
    }

    private ResumoTarefas somar(long alunoId, Collection<Livro> livros, String unidades) {
      int[] n = {0, Integer.MAX_VALUE};
      if (unidades != null) {
        String[] partes = unidades.split("-");
        n[0] = Integer.parseInt(partes[0]);
        n[1] = Integer.parseInt(partes[partes.length - 1]);
      }
      ResumoTarefas soma =
          entregas.getOrDefault(alunoId, List.of()).stream()
              .filter(e -> livros.contains(new Livro(e.turmaId(), e.ciclo())))
              .filter(e ->
                  unidades == null
                      || (e.unidade() != null && e.unidade() >= n[0] && e.unidade() <= n[1]))
              .map(e -> new ResumoTarefas(e.feitas(), e.parte(), e.naoFeitas()))
              .reduce(ResumoTarefas.NENHUMA, ResumoTarefas::mais);
      return soma.total() == 0 ? null : soma;
    }
  }
}
