package br.com.cca.gestao.avaliacoes.aplicacao;

import br.com.cca.gestao.avaliacoes.aplicacao.Riscos.EmRisco;
import br.com.cca.gestao.avaliacoes.aplicacao.Riscos.Motivo;
import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.AvisosDoDia;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Avisa quem lança notas dos alunos das turmas dele que precisam de atenção. */
@Component
class AlunosEmRisco implements AvisosDoDia {
  private final LivrosDasTurmas livros;
  private final Riscos riscos;

  AlunosEmRisco(LivrosDasTurmas livros, Riscos riscos) {
    this.livros = livros;
    this.riscos = riscos;
  }

  @Override
  public boolean pesado() {
    return true;
  }

  @Override
  public List<Aviso> novos(UsuarioAtual quem, Set<String> ja) {
    if (!quem.pode(LeituraDeNotas.LANCAR)) return List.of();
    List<Aviso> l = new ArrayList<>();
    for (EmRisco x : riscos.das(livros.visiveis(LeituraDeNotas.VER, quem), quem)) {
      List<Motivo> novos =
          x.motivos().stream()
              // Nota por lançar é tarefa do professor, e não aviso sobre o aluno.
              .filter(m -> m != Motivo.PENDENTES && !ja.contains(chave(x, m)))
              .toList();
      if (!novos.isEmpty()) l.add(aviso(x, novos));
    }
    return l;
  }

  private static Aviso aviso(EmRisco x, List<Motivo> motivos) {
    return new Aviso(
        Aviso.Tipo.ACADEMICO,
        "RISCO",
        Map.of(
            "aluno",
            x.aluno().nome(),
            "turma",
            x.turma().turma(),
            "motivos",
            motivos.stream().map(Enum::name).collect(Collectors.joining(","))),
        "/alunos/" + x.aluno().id(),
        motivos.stream().map(m -> chave(x, m)).toList());
  }

  /** Uma vez por livro: no seguinte, o mesmo problema avisa de novo. */
  private static String chave(EmRisco x, Motivo m) {
    return "risco:"
        + x.aluno().id()
        + ":"
        + x.turma().turmaId()
        + ":"
        + x.turma().ciclo()
        + ":"
        + m;
  }
}
