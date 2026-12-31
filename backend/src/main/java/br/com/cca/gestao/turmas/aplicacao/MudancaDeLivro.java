package br.com.cca.gestao.turmas.aplicacao;

import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.turmas.dominio.Turma;
import br.com.cca.gestao.turmas.dominio.Vinculo;
import br.com.cca.gestao.turmas.infra.TurmaRepository;
import br.com.cca.gestao.turmas.infra.VinculoRepository;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * O que o fechamento de um livro muda na turma. Quem chama conferiu a permissão e já está na {@link
 * br.com.cca.gestao.compartilhado.historico.Fila}.
 */
@Service
@Transactional(propagation = Propagation.MANDATORY)
public class MudancaDeLivro {
  /** Onde o aluno está hoje em um idioma. */
  public record Lugar(long turmaId, int ciclo) {}

  private final TurmaRepository turmas;
  private final VinculoRepository vinculos;
  private final AlunosNaTurma alunos;
  private final Catalogo catalogo;
  private final Movimentos movimentos;

  MudancaDeLivro(
      TurmaRepository turmas,
      VinculoRepository vinculos,
      AlunosNaTurma alunos,
      Catalogo catalogo,
      Movimentos movimentos) {
    this.turmas = turmas;
    this.vinculos = vinculos;
    this.alunos = alunos;
    this.catalogo = catalogo;
    this.movimentos = movimentos;
  }

  /**
   * A turma continua a mesma, em outro livro ou de novo no mesmo.
   *
   * @param saem quem não passou, quando alguém passou
   */
  public void seguir(long turmaId, long livroId, Collection<Long> saem, UsuarioAtual quem) {
    Turma t = turmas.findById(turmaId).orElseThrow();
    List<Vinculo> dentro = dentro(turmaId);
    alunos.sair(
        dentro.stream().filter(v -> saem.contains(v.alunoId())).toList(),
        Vinculo.Saida.REPROVACAO,
        quem);
    long antes = t.atual().livroId();
    t.seguir(livroId, catalogo.avaliacaoEmUso(livroId).orElse(null), Datas.hoje());
    dentro.stream().filter(Vinculo::ativo).forEach(v -> v.seguir(t.numeroDoCiclo()));
    turmas.flush();
    var livros = catalogo.livros();
    String nome = livros.get(livroId).nome();
    if (antes == livroId) anotar(t, "LIVRO_REPETIDO", Map.of("livro", nome), quem);
    else anotar(t, "LIVRO", Map.of("de", livros.get(antes).nome(), "para", nome), quem);
  }

  /** Fim do último livro: o curso acabou. */
  public void encerrar(long turmaId, UsuarioAtual quem) {
    Turma t = turmas.findById(turmaId).orElseThrow();
    for (Vinculo v : dentro(turmaId)) {
      v.sair(Datas.hoje(), Vinculo.Saida.ENCERRAMENTO);
      movimentos.anotar(
          Movimentos.Ficha.ALUNO,
          v.alunoId(),
          "TURMA_SAIDA",
          Map.of("turma", t.nome()),
          quem.nome());
    }
    t.encerrar();
    turmas.flush();
    anotar(t, "ENCERRAMENTO", Map.of(), quem);
  }

  public Optional<Lugar> lugar(long alunoId, long idiomaId) {
    return atual(alunoId, idiomaId).map(v -> new Lugar(v.turmaId(), v.ultimoCiclo()));
  }

  /** O resultado mudou: o aluno que tinha seguido com a turma sai dela, como se não seguisse. */
  public void desfazerIda(long alunoId, long idiomaId, UsuarioAtual quem) {
    Vinculo v = atual(alunoId, idiomaId).orElseThrow();
    v.voltar();
    alunos.sair(List.of(v), Vinculo.Saida.REPROVACAO, quem);
  }

  private Optional<Vinculo> atual(long alunoId, long idiomaId) {
    return vinculos.findByAlunoIdAndFimIsNullOrderById(alunoId).stream()
        .filter(v -> v.idiomaId() == idiomaId)
        .findFirst();
  }

  private List<Vinculo> dentro(long turmaId) {
    return vinculos.findByTurmaIdOrderById(turmaId).stream().filter(Vinculo::ativo).toList();
  }

  private void anotar(Turma t, String tipo, Map<String, String> dados, UsuarioAtual quem) {
    movimentos.anotar(Movimentos.Ficha.TURMA, t.id(), tipo, dados, quem.nome());
  }
}
