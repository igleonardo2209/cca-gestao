package br.com.cca.gestao.alunos.aplicacao;

import br.com.cca.gestao.alunos.dominio.Aluno;
import br.com.cca.gestao.alunos.dominio.Aluno.SituacaoPercurso;
import br.com.cca.gestao.alunos.infra.AlunoRepository;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Porta dos alunos para o fechamento dos livros. Quem chama conferiu a permissão e já está na
 * {@link br.com.cca.gestao.compartilhado.historico.Fila}.
 */
@Service
@Transactional(propagation = Propagation.MANDATORY)
public class Percursos {
  /** O livro do aluno em um idioma. */
  public record Percurso(long livroId, boolean concluido, boolean interrompido) {}

  private final AlunoRepository alunos;
  private final Movimentos movimentos;

  Percursos(AlunoRepository alunos, Movimentos movimentos) {
    this.alunos = alunos;
    this.movimentos = movimentos;
  }

  public Percurso de(long alunoId, long idiomaId) {
    var p = aluno(alunoId).percurso(idiomaId).orElseThrow();
    return new Percurso(
        p.livroId(),
        p.situacao() == SituacaoPercurso.CONCLUIDO,
        p.situacao() == SituacaoPercurso.INTERROMPIDO);
  }

  public void levar(long alunoId, long idiomaId, long livroId, boolean concluido) {
    aluno(alunoId)
        .levar(
            idiomaId, livroId, concluido ? SituacaoPercurso.CONCLUIDO : SituacaoPercurso.EM_CURSO);
    alunos.flush();
  }

  public void anotar(long alunoId, String tipo, Map<String, String> dados, UsuarioAtual quem) {
    movimentos.anotar(Movimentos.Ficha.ALUNO, alunoId, tipo, dados, quem.nome());
  }

  private Aluno aluno(long id) {
    return alunos.findById(id).orElseThrow();
  }
}
