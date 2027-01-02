package br.com.cca.gestao.mural.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.AlunosVisiveis;
import br.com.cca.gestao.arquivos.aplicacao.Fotos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas.Resumo;
import java.text.Collator;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** As pessoas ativas da escola, sem dado de contato. */
@Service
@Transactional(readOnly = true)
public class Mural {
  public record Turma(long id, String nome, String emoji) {}

  /**
   * @param dono alunos ou equipe
   * @param grupo ALUNO, PROFESSOR ou o cargo do funcionário
   * @param detalhe idiomas do professor ou setor do funcionário
   */
  public record Pessoa(
      String dono,
      long id,
      String nome,
      String grupo,
      String detalhe,
      List<Long> turmaIds,
      long foto) {}

  public record Pagina(List<Turma> turmas, List<Pessoa> pessoas) {}

  private final Equipe equipe;
  private final AlunosVisiveis alunos;
  private final LeituraDeTurmas turmas;
  private final Fotos fotos;

  Mural(Equipe equipe, AlunosVisiveis alunos, LeituraDeTurmas turmas, Fotos fotos) {
    this.equipe = equipe;
    this.alunos = alunos;
    this.turmas = turmas;
    this.fotos = fotos;
  }

  public Pagina montar(UsuarioAtual quem) {
    Collator alfabetica = Collator.getInstance(Locale.of("pt", "BR"));
    List<Resumo> visiveis = turmas.listar(quem).stream().filter(Resumo::ativa).toList();
    return new Pagina(
        visiveis.stream()
            .map(t -> new Turma(t.id(), t.nome(), t.emoji()))
            .sorted(Comparator.comparing(Turma::nome, alfabetica))
            .toList(),
        Stream.concat(daEquipe(visiveis), dosAlunos(visiveis, quem))
            .sorted(Comparator.comparing(Pessoa::nome, alfabetica))
            .toList());
  }

  private Stream<Pessoa> daEquipe(List<Resumo> visiveis) {
    var l = equipe.noMural();
    Map<Long, Long> f =
        fotos.versoes(Fotos.Dono.EQUIPE, l.stream().map(Equipe.NoMural::id).toList());
    return l.stream()
        .map(c ->
            new Pessoa(
                "equipe",
                c.id(),
                c.nome(),
                c.grupo(),
                c.detalhe(),
                visiveis.stream().filter(t -> t.professorId() == c.id()).map(Resumo::id).toList(),
                f.getOrDefault(c.id(), 0L)));
  }

  private Stream<Pessoa> dosAlunos(List<Resumo> visiveis, UsuarioAtual quem) {
    var l = alunos.listar(quem).stream().filter(AlunosVisiveis.Visto::ativo).toList();
    Map<Long, Long> f =
        fotos.versoes(Fotos.Dono.ALUNO, l.stream().map(AlunosVisiveis.Visto::id).toList());
    return l.stream()
        .map(a ->
            new Pessoa(
                "alunos",
                a.id(),
                a.nome(),
                "ALUNO",
                "",
                visiveis.stream()
                    .filter(t -> t.alunoIds().contains(a.id()))
                    .map(Resumo::id)
                    .toList(),
                f.getOrDefault(a.id(), 0L)));
  }
}
