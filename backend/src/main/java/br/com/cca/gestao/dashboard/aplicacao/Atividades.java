package br.com.cca.gestao.dashboard.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.AlunosVisiveis;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.historico.Movimentos.Ficha;
import br.com.cca.gestao.compartilhado.historico.Movimentos.Movimento;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.frequencia.aplicacao.AulasNosRelatorios;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** O que aconteceu por último nos cadastros e nas aulas. */
@Component
class Atividades {
  private static final int QUANTAS = 8;

  /**
   * @param alvo nome do aluno ou da turma
   * @param rota partes do endereço da tela
   */
  record Atividade(@JsonUnwrapped Movimento movimento, String alvo, List<Object> rota) {}

  private final Movimentos movimentos;
  private final AulasNosRelatorios aulas;
  private final AlunosVisiveis alunos;

  Atividades(Movimentos movimentos, AulasNosRelatorios aulas, AlunosVisiveis alunos) {
    this.movimentos = movimentos;
    this.aulas = aulas;
    this.alunos = alunos;
  }

  /** O histórico dos alunos só entra para quem vê todos. */
  List<Atividade> ultimas(
      List<AlunosVisiveis.Visto> visiveis, List<LeituraDeTurmas.Resumo> dela, UsuarioAtual quem) {
    Map<Long, String> pessoas =
        visiveis.stream()
            .collect(Collectors.toMap(AlunosVisiveis.Visto::id, AlunosVisiveis.Visto::nome));
    Map<Long, String> turmas =
        dela.stream()
            .collect(Collectors.toMap(LeituraDeTurmas.Resumo::id, LeituraDeTurmas.Resumo::nome));
    List<Atividade> l = new ArrayList<>();
    for (var m : movimentos.ultimos(alunos.todos(quem), turmas.keySet(), QUANTAS)) {
      boolean aluno = m.ficha() == Ficha.ALUNO;
      l.add(
          new Atividade(
              m.movimento(),
              (aluno ? pessoas : turmas).get(m.fichaId()),
              List.of(aluno ? "/alunos" : "/turmas", m.fichaId())));
    }
    if (quem.pode("frequencia:ver"))
      for (var a : aulas.ultimas(turmas.keySet(), QUANTAS))
        l.add(
            new Atividade(
                new Movimento("AULA", Map.of("data", a.data().toString()), a.em(), a.por()),
                turmas.get(a.turmaId()),
                List.of("/frequencia", a.turmaId(), a.data().toString())));
    l.sort(Comparator.comparing((Atividade a) -> a.movimento.em()).reversed());
    return l.stream().limit(QUANTAS).toList();
  }
}
