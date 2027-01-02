package br.com.cca.gestao.turmas.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.TurmasDosAlunos;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.LivroResumo;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.turmas.dominio.Turma;
import br.com.cca.gestao.turmas.dominio.Vinculo;
import br.com.cca.gestao.turmas.infra.TurmaRepository;
import br.com.cca.gestao.turmas.infra.VinculoRepository;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Responde aos alunos o que eles precisam das turmas. */
@Component
@Transactional
class LigacaoComAlunos implements TurmasDosAlunos {
  private static final Comparator<Passagem> ATUAL_PRIMEIRO =
      Comparator.comparing((Passagem p) -> p.fim() == null ? LocalDate.MAX : p.fim())
          .thenComparing(Passagem::inicio)
          .reversed();

  private final TurmaRepository turmas;
  private final VinculoRepository vinculos;
  private final LeituraDeTurmas leitura;
  private final AlunosNaTurma alunosNaTurma;
  private final Catalogo catalogo;

  LigacaoComAlunos(
      TurmaRepository turmas,
      VinculoRepository vinculos,
      LeituraDeTurmas leitura,
      AlunosNaTurma alunosNaTurma,
      Catalogo catalogo) {
    this.turmas = turmas;
    this.vinculos = vinculos;
    this.leitura = leitura;
    this.alunosNaTurma = alunosNaTurma;
    this.catalogo = catalogo;
  }

  @Override
  public Map<Long, List<Passagem>> de(Collection<Long> alunos) {
    List<Vinculo> l = vinculos.findByAlunoIdInOrderById(alunos);
    if (l.isEmpty()) return Map.of();
    Map<Long, Turma> porId =
        turmas.findAllById(l.stream().map(Vinculo::turmaId).distinct().toList()).stream()
            .collect(Collectors.toMap(Turma::id, Function.identity()));
    Map<Long, LivroResumo> livros = catalogo.livros();
    Map<Long, String> nomes = leitura.nomesDaEquipe();
    return l.stream()
        .collect(
            Collectors.groupingBy(
                Vinculo::alunoId,
                Collectors.collectingAndThen(
                    Collectors.mapping(
                        v -> passagem(v, porId.get(v.turmaId()), livros, nomes),
                        Collectors.toList()),
                    x -> x.stream().sorted(ATUAL_PRIMEIRO).toList())));
  }

  /** O livro e o professor são os da época em que o aluno saiu. */
  private static Passagem passagem(
      Vinculo v, Turma t, Map<Long, LivroResumo> livros, Map<Long, String> nomes) {
    Turma.Ciclo c = t.ciclo(v.ultimoCiclo());
    LivroResumo livro = livros.get(c.livroId());
    return new Passagem(
        t.id(),
        t.chave(v.ultimoCiclo()),
        t.nome(),
        livro.idioma(),
        livro.nome(),
        nomes.get(c.professorId()),
        t.dados().ano(),
        t.horarios(),
        v.inicio(),
        v.fim(),
        v.saida() == null ? null : v.saida().name());
  }

  @Override
  public Set<Long> doProfessor(long colaboradorId) {
    var dele = leitura.deQuemDaAula(colaboradorId);
    Set<Long> ids =
        turmas.findAllByOrderById().stream()
            .filter(dele)
            .map(Turma::id)
            .collect(Collectors.toSet());
    return vinculos.findByFimIsNullOrderById().stream()
        .filter(v -> ids.contains(v.turmaId()))
        .map(Vinculo::alunoId)
        .collect(Collectors.toSet());
  }

  @Override
  public Optional<String> turmaAtual(long alunoId, long idiomaId) {
    return dentro(alunoId, idiomaId).stream()
        .findFirst()
        .map(v -> turmas.findById(v.turmaId()).orElseThrow().nome());
  }

  @Override
  public void interromper(long alunoId, Long idiomaId, UsuarioAtual quem) {
    alunosNaTurma.sair(dentro(alunoId, idiomaId), Vinculo.Saida.INTERRUPCAO, quem);
  }

  private List<Vinculo> dentro(long alunoId, Long idiomaId) {
    return vinculos.findByAlunoIdAndFimIsNullOrderById(alunoId).stream()
        .filter(v -> idiomaId == null || v.idiomaId() == idiomaId)
        .toList();
  }
}
