package br.com.cca.gestao.dashboard.aplicacao;

import br.com.cca.gestao.avaliacoes.aplicacao.Riscos;
import br.com.cca.gestao.avaliacoes.aplicacao.Riscos.EmRisco;
import br.com.cca.gestao.avaliacoes.aplicacao.Riscos.Motivo;
import br.com.cca.gestao.compartilhado.memoria.Memoria;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** A lista de alunos em risco como as telas mostram. */
@Service
@Transactional(readOnly = true)
public class AlunosEmAtencao {
  /**
   * @param frequencia do ano, no idioma, em %
   * @param baixas notas abaixo da média
   * @param pendentes notas que a turma tem e o aluno não
   */
  public record Visto(
      long alunoId,
      String codigo,
      String nome,
      long turmaId,
      String turma,
      String idioma,
      String professor,
      BigDecimal media,
      Double frequencia,
      List<Motivo> motivos,
      int baixas,
      int pendentes) {}

  private final LivrosDasTurmas livros;
  private final Riscos riscos;
  private final Memoria memoria;

  AlunosEmAtencao(LivrosDasTurmas livros, Riscos riscos, Memoria memoria) {
    this.livros = livros;
    this.riscos = riscos;
    this.memoria = memoria;
  }

  /**
   * @param aluno {@code null} para todos
   * @param turma {@code null} para todas
   */
  public List<Visto> listar(Long aluno, Long turma, UsuarioAtual quem) {
    if (!quem.pode("avaliacoes:ver")) return List.of();
    if (aluno == null && turma == null)
      return memoria.de("emAtencao", quem, "", () -> procurar(null, null, quem));
    return procurar(aluno, turma, quem);
  }

  private List<Visto> procurar(Long aluno, Long turma, UsuarioAtual quem) {
    var l =
        livros.visiveis("avaliacoes:ver", quem).stream()
            .filter(t -> turma == null || t.turmaId() == turma)
            .filter(t -> aluno == null || t.alunos().contains(aluno))
            .toList();
    return riscos.das(l, quem).stream()
        .filter(x -> aluno == null || x.aluno().id() == aluno)
        .map(AlunosEmAtencao::visto)
        .toList();
  }

  private static Visto visto(EmRisco x) {
    return new Visto(
        x.aluno().id(),
        x.aluno().codigo(),
        x.aluno().nome(),
        x.turma().turmaId(),
        x.turma().turma(),
        x.turma().idioma(),
        x.turma().professor(),
        x.media(),
        x.frequencia(),
        x.motivos(),
        x.baixas(),
        x.pendentes());
  }
}
