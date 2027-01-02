package br.com.cca.gestao.avaliacoes.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.NotasDosAlunos;
import br.com.cca.gestao.avaliacoes.dominio.Calculo;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoLivro;
import br.com.cca.gestao.avaliacoes.infra.Resultados;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.frequencia.aplicacao.ResumoTarefas;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.util.List;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Um resumo por livro que o aluno fez em cada turma; o transferido segue na turma nova. */
@Component
@Transactional(readOnly = true)
class NotasDaFicha implements NotasDosAlunos {
  private final LivrosDasTurmas livros;
  private final Quadros quadros;
  private final Resultados resultados;

  NotasDaFicha(LivrosDasTurmas livros, Quadros quadros, Resultados resultados) {
    this.livros = livros;
    this.quadros = quadros;
    this.resultados = resultados;
  }

  @Override
  public List<NotasDoLivro> de(long alunoId) {
    UsuarioAtual quem = UsuarioAtual.buscar().orElse(null);
    if (quem == null || !quem.pode(LeituraDeNotas.VER)) return List.of();
    List<TurmaNoLivro> l =
        livros.visiveis(LeituraDeNotas.VER, quem).stream()
            .filter(t -> t.esquemaId() != null)
            .filter(t ->
                t.passagens().stream().anyMatch(p -> p.alunoId() == alunoId && !p.transferido()))
            .toList();
    if (l.isEmpty()) return List.of();
    Quadro q = quadros.de(l);
    List<Resultados.DoAluno> fins = resultados.de(alunoId);
    return l.stream()
        .map(t -> {
          ResultadoLivro r = Calculo.livro(q.resultados(t, alunoId));
          ResumoTarefas tarefas = q.tarefas(t, alunoId);
          String fim =
              fins.stream()
                  .filter(x -> x.turmaId() == t.turmaId() && x.ciclo() == t.ciclo())
                  .map(x -> x.resultado().name())
                  .findFirst()
                  .orElse(null);
          return new NotasDoLivro(
              t.chave(),
              t.turma(),
              t.livro(),
              r.media(),
              r.parcial(),
              r.situacao().name(),
              fim,
              t.passado() || fim != null,
              tarefas == null
                  ? null
                  : new Tarefas(tarefas.feitas(), tarefas.parte(), tarefas.naoFeitas()));
        })
        .toList();
  }
}
