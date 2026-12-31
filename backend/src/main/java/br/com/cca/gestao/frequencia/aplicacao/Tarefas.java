package br.com.cca.gestao.frequencia.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.arquivos.aplicacao.Fotos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Paginas;
import br.com.cca.gestao.frequencia.aplicacao.LeituraDeAulas.AlunoNaTarefa;
import br.com.cca.gestao.frequencia.dominio.Aula;
import br.com.cca.gestao.frequencia.dominio.Presenca;
import br.com.cca.gestao.frequencia.infra.AulaRepository;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.text.Collator;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** As tarefas de casa de uma turma, de todos os livros. */
@Service
@Transactional(readOnly = true)
public class Tarefas {
  /**
   * @param aulaSeguinte em que se confere; {@code null} enquanto a tarefa espera a próxima aula
   * @param foraDaNota sem unidade, em livro que conta as tarefas
   */
  public record Tarefa(
      LocalDate data,
      String texto,
      Paginas paginas,
      Integer unidade,
      boolean foraDaNota,
      String livro,
      LocalDate aulaSeguinte,
      boolean conferida,
      @JsonUnwrapped ResumoTarefas resumo,
      List<AlunoNaTarefa> alunos) {}

  public record DoAluno(long id, long foto, String nome, ResumoTarefas resumo) {}

  /**
   * @param tarefas da mais nova para a mais antiga
   * @param alunos total no livro atual; quem mais deixou de fazer vem primeiro
   */
  public record DaTurma(
      long id,
      String nome,
      String livro,
      boolean podeConferir,
      List<Tarefa> tarefas,
      List<DoAluno> alunos) {}

  private final AulaRepository aulas;
  private final Alcances alcances;
  private final LivrosDasTurmas livros;
  private final AulasNosLivros contagens;
  private final CadastroDeAlunos alunos;
  private final Fotos fotos;

  Tarefas(
      AulaRepository aulas,
      Alcances alcances,
      LivrosDasTurmas livros,
      AulasNosLivros contagens,
      CadastroDeAlunos alunos,
      Fotos fotos) {
    this.fotos = fotos;
    this.aulas = aulas;
    this.alcances = alcances;
    this.livros = livros;
    this.contagens = contagens;
    this.alunos = alunos;
  }

  public DaTurma da(long turmaId, UsuarioAtual quem) {
    TurmaEmAula t = alcances.turma(turmaId, quem);
    TurmaNoLivro atual = livros.da(turmaId).getLast();
    List<Aula> dadas = new ArrayList<>(aulas.findByTurmaIdOrderByDataDesc(turmaId));
    Collections.reverse(dadas);
    Map<Long, String> nomes =
        alunos
            .achar(
                Stream.concat(
                        atual.alunos().stream(),
                        dadas.stream()
                            .flatMap(a ->
                                Stream.concat(
                                    a.presencas().keySet().stream(),
                                    a.entregas().keySet().stream())))
                    .collect(Collectors.toSet()))
            .values()
            .stream()
            .collect(Collectors.toMap(AlunoResumo::id, AlunoResumo::nome));
    Map<Long, Long> versoes = fotos.versoes(Fotos.Dono.ALUNO, nomes.keySet());
    List<Tarefa> l = new ArrayList<>();
    for (int i = 0; i < dadas.size(); i++)
      if (dadas.get(i).escrito().temTarefa())
        l.add(
            tarefa(
                t, dadas.get(i), i + 1 < dadas.size() ? dadas.get(i + 1) : null, nomes, versoes));
    Collections.reverse(l);
    return new DaTurma(
        t.id(),
        t.nome(),
        t.livro().nome(),
        alcances.registra(t, Datas.hoje(), quem),
        l,
        totais(atual, nomes, versoes));
  }

  private static Tarefa tarefa(
      TurmaEmAula t, Aula a, Aula seguinte, Map<Long, String> nomes, Map<Long, Long> versoes) {
    var e = a.escrito();
    var livro = t.livros().get(a.ciclo() - 1);
    Map<Long, Presenca> depois = seguinte == null ? Map.of() : seguinte.presencas();
    Set<Long> ids =
        Stream.concat(depois.keySet().stream(), a.entregas().keySet().stream())
            .collect(Collectors.toSet());
    return new Tarefa(
        a.data(),
        e.tarefa(),
        e.tarefaPaginas(),
        e.tarefaUnidade(),
        e.tarefaUnidade() == null && livro.contaTarefas(),
        livro.nome(),
        seguinte == null ? null : seguinte.data(),
        !a.entregas().isEmpty(),
        contar(a.entregas().values()),
        ids.stream()
            .map(id ->
                new AlunoNaTarefa(
                    id,
                    versoes.getOrDefault(id, 0L),
                    nomes.get(id),
                    a.entregas().get(id),
                    depois.containsKey(id)
                        && depois.get(id).situacao() != Presenca.Situacao.PRESENTE))
            .sorted(Comparator.comparing(AlunoNaTarefa::nome, alfabetica()))
            .toList());
  }

  /** Quem trocou de turma no meio do livro traz as tarefas da outra. */
  private List<DoAluno> totais(
      TurmaNoLivro atual, Map<Long, String> nomes, Map<Long, Long> versoes) {
    var origens = livros.origens(atual.alunos());
    Map<Long, List<AulasNosLivros.Livro>> deCada =
        atual.alunos().stream()
            .collect(
                Collectors.toMap(id -> id, id -> AulasNosLivros.doLivro(atual, origens.get(id))));
    var lidas =
        contagens.ler(
            deCada.values().stream()
                .flatMap(List::stream)
                .map(AulasNosLivros.Livro::turmaId)
                .collect(Collectors.toSet()));
    return deCada.entrySet().stream()
        .map(x ->
            new DoAluno(
                x.getKey(),
                versoes.getOrDefault(x.getKey(), 0L),
                nomes.get(x.getKey()),
                lidas.tarefas(x.getKey(), x.getValue())))
        .sorted(
            Comparator.comparingLong((DoAluno a) -> a.resumo == null ? 0 : -a.resumo.naoFeitas())
                .thenComparingLong(a -> a.resumo == null ? 0 : -a.resumo.parte())
                .thenComparing(DoAluno::nome, alfabetica()))
        .toList();
  }

  private static ResumoTarefas contar(Collection<Aula.Entrega> l) {
    return new ResumoTarefas(
        l.stream().filter(e -> e == Aula.Entrega.FEZ).count(),
        l.stream().filter(e -> e == Aula.Entrega.PARTE).count(),
        l.stream().filter(e -> e == Aula.Entrega.NAO_FEZ).count());
  }

  private static Collator alfabetica() {
    return Collator.getInstance(Locale.of("pt", "BR"));
  }
}
