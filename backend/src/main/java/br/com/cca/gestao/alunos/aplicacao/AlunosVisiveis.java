package br.com.cca.gestao.alunos.aplicacao;

import br.com.cca.gestao.alunos.dominio.Aluno;
import br.com.cca.gestao.alunos.infra.AlunoRepository;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.historico.Movimentos.Marco;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Porta dos alunos para o dashboard e a busca: só os que a pessoa alcança. */
@Service
@Transactional(readOnly = true)
public class AlunosVisiveis {
  /** O que muda a situação do cadastro, e se depois disso o aluno está ativo. */
  private static final Map<String, Boolean> MUDANCAS =
      Map.of("RETORNO", true, "INATIVACAO", false, "DESISTENCIA", false);

  public record Visto(
      long id,
      String codigo,
      String nome,
      LocalDate nascimento,
      LocalDate entrada,
      Aluno.Situacao situacao,
      boolean anonimizado) {
    public boolean ativo() {
      return situacao == Aluno.Situacao.ATIVO;
    }

    public boolean inativo() {
      return situacao == Aluno.Situacao.INATIVO;
    }

    public boolean desistente() {
      return situacao == Aluno.Situacao.DESISTENTE;
    }

    /** Sem dado pessoal em registro que imprima o objeto. */
    @Override
    public String toString() {
      return "Visto[" + id + "]";
    }
  }

  public record NoIdioma(long idiomaId, long alunos) {}

  /** A situação de cada um em qualquer dia, refeita pelo histórico. */
  public static final class Historico {
    private final Map<Long, List<Marco>> marcos;

    private Historico(Map<Long, List<Marco>> marcos) {
      this.marcos = marcos;
    }

    /** No fim do dia. */
    public boolean ativo(Visto a, LocalDate dia) {
      if (a.entrada.isAfter(dia)) return false;
      List<Marco> l = marcos.getOrDefault(a.id, List.of());
      if (l.isEmpty()) return a.ativo();
      return l.stream()
          .filter(m -> !m.em().atZone(Datas.ZONA).toLocalDate().isAfter(dia))
          .reduce((x, y) -> y)
          .map(m -> MUDANCAS.get(m.tipo()))
          // Antes da primeira mudança valia o contrário dela.
          .orElseGet(() -> !MUDANCAS.get(l.getFirst().tipo()));
    }
  }

  private final AlunoRepository alunos;
  private final TurmasDosAlunos turmas;
  private final Movimentos movimentos;

  AlunosVisiveis(AlunoRepository alunos, TurmasDosAlunos turmas, Movimentos movimentos) {
    this.alunos = alunos;
    this.turmas = turmas;
    this.movimentos = movimentos;
  }

  public boolean todos(UsuarioAtual quem) {
    return Alunos.veTodos(quem);
  }

  /** Na ordem do cadastro. */
  public List<Visto> listar(UsuarioAtual quem) {
    if (!quem.pode(Alunos.VER)) return List.of();
    List<Visto> l = alunos.vistos();
    if (todos(quem)) return l;
    Set<Long> dele = turmas.doProfessor(quem.colaboradorId());
    return l.stream().filter(a -> dele.contains(a.id)).toList();
  }

  public Historico historico() {
    return new Historico(movimentos.marcos(Movimentos.Ficha.ALUNO, MUDANCAS.keySet()));
  }

  /** Quantos alunos ativos estudam cada idioma, mesmo sem turma. */
  public Map<Long, Long> porIdioma() {
    return alunos.porIdioma(Aluno.Situacao.ATIVO, Aluno.SituacaoPercurso.EM_CURSO).stream()
        .collect(Collectors.toMap(NoIdioma::idiomaId, NoIdioma::alunos));
  }
}
