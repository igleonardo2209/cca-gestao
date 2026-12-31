package br.com.cca.gestao.avaliacoes.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.avaliacoes.aplicacao.Quadro.Avaliacao;
import br.com.cca.gestao.avaliacoes.aplicacao.Quadro.DoAluno;
import br.com.cca.gestao.avaliacoes.dominio.Calculo;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoLivro;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoProva;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.SituacaoLivro;
import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.AvisosDoDia;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.frequencia.aplicacao.PainelDeFrequencia;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Avisa quem lança notas dos alunos das turmas dele que precisam de atenção. */
@Component
class AlunosEmRisco implements AvisosDoDia {
  /** Na ordem de gravidade. */
  enum Motivo {
    /** Quem termina o livro em recuperação é reprovado. */
    REPROVACAO,
    MEDIA,
    FREQUENCIA,
    /** Mais de uma nota abaixo da média. */
    BAIXO
  }

  private record NaTurma(long alunoId, long turmaId) {}

  private final LivrosDasTurmas livros;
  private final Quadros quadros;
  private final PainelDeFrequencia frequencia;
  private final CadastroDeAlunos alunos;

  AlunosEmRisco(
      LivrosDasTurmas livros,
      Quadros quadros,
      PainelDeFrequencia frequencia,
      CadastroDeAlunos alunos) {
    this.alunos = alunos;
    this.livros = livros;
    this.quadros = quadros;
    this.frequencia = frequencia;
  }

  @Override
  public boolean pesado() {
    return true;
  }

  @Override
  public List<Aviso> novos(UsuarioAtual quem, Set<String> ja) {
    if (!quem.pode(LeituraDeNotas.LANCAR)) return List.of();
    List<TurmaNoLivro> turmas =
        livros.visiveis(LeituraDeNotas.VER, quem).stream().filter(TurmaNoLivro::emCurso).toList();
    if (turmas.isEmpty()) return List.of();
    List<PainelDeFrequencia.DoAluno> noAno =
        quem.pode("frequencia:ver") ? frequencia.ver(null, null, quem).alunos() : List.of();
    Set<NaTurma> faltosos =
        noAno.stream()
            .filter(a -> a.totais().alerta())
            .map(a -> new NaTurma(a.id(), a.turmaId()))
            .collect(Collectors.toSet());
    Quadro q = quadros.de(turmas);
    var pessoas =
        alunos.achar(turmas.stream().flatMap(t -> t.alunos().stream()).collect(Collectors.toSet()));
    List<Aviso> l = new ArrayList<>();
    for (TurmaNoLivro t : turmas)
      for (long id : t.alunos()) {
        List<Motivo> novos =
            motivos(t, q, id, faltosos.contains(new NaTurma(id, t.turmaId()))).stream()
                .filter(m -> !ja.contains(chave(t, id, m)))
                .toList();
        if (!novos.isEmpty()) l.add(aviso(t, id, pessoas.get(id).nome(), novos));
      }
    return l;
  }

  private static Aviso aviso(TurmaNoLivro t, long alunoId, String aluno, List<Motivo> motivos) {
    return new Aviso(
        Aviso.Tipo.ACADEMICO,
        "RISCO",
        Map.of(
            "aluno",
            aluno,
            "turma",
            t.turma(),
            "motivos",
            motivos.stream().map(Enum::name).collect(Collectors.joining(","))),
        "/alunos/" + alunoId,
        motivos.stream().map(m -> chave(t, alunoId, m)).toList());
  }

  /** Uma vez por livro: no seguinte, o mesmo problema avisa de novo. */
  private static String chave(TurmaNoLivro t, long alunoId, Motivo m) {
    return "risco:" + alunoId + ":" + t.turmaId() + ":" + t.ciclo() + ":" + m;
  }

  static List<Motivo> motivos(TurmaNoLivro t, Quadro q, long alunoId, boolean faltoso) {
    List<Motivo> l = new ArrayList<>();
    if (t.esquemaId() != null) {
      List<ResultadoProva> provas = new ArrayList<>();
      int baixas = 0;
      for (String p : q.provas(t)) {
        List<DoAluno> criterios = q.doAluno(t, alunoId, p);
        ResultadoProva r = q.julgar(t, alunoId, p, criterios);
        provas.add(r);
        if (!r.dispensada())
          for (DoAluno c : criterios) baixas += baixas(q, c, alunoId, q.regras(t).mediaMinima());
      }
      ResultadoLivro livro = Calculo.livro(provas);
      if (livro.situacao() == SituacaoLivro.EM_RECUPERACAO) l.add(Motivo.REPROVACAO);
      if (livro.media() != null && livro.media().compareTo(q.regras(t).mediaMinima()) < 0)
        l.add(Motivo.MEDIA);
      if (faltoso) l.add(Motivo.FREQUENCIA);
      if (baixas > 1) l.add(Motivo.BAIXO);
    } else if (faltoso) l.add(Motivo.FREQUENCIA);
    return l;
  }

  /** Quantas notas do critério ficaram abaixo da média, em %. */
  private static int baixas(Quadro q, DoAluno c, long alunoId, BigDecimal media) {
    if (q.pelasTarefas(c, alunoId))
      return abaixo(c.nota().valor(), c.criterio().pontos(), media) ? 1 : 0;
    int n = 0;
    for (Avaliacao a : c.avaliacoes())
      if (abaixo(q.melhor(a, alunoId), a.dados().maximo(), media)) n++;
    return n;
  }

  private static boolean abaixo(BigDecimal valor, BigDecimal maximo, BigDecimal media) {
    return valor != null
        && valor.multiply(BigDecimal.valueOf(100)).compareTo(media.multiply(maximo)) < 0;
  }
}
