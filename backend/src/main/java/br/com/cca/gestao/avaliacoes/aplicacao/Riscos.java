package br.com.cca.gestao.avaliacoes.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.avaliacoes.aplicacao.Quadro.Avaliacao;
import br.com.cca.gestao.avaliacoes.aplicacao.Quadro.DoAluno;
import br.com.cca.gestao.avaliacoes.dominio.Calculo;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoLivro;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoProva;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.SituacaoLivro;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.frequencia.aplicacao.PainelDeFrequencia;
import br.com.cca.gestao.frequencia.aplicacao.Totais;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.math.BigDecimal;
import java.text.Collator;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Alunos que precisam de atenção no livro atual. */
@Service
@Transactional(readOnly = true)
public class Riscos {
  /** Na ordem de gravidade. */
  public enum Motivo {
    /** Quem termina o livro em recuperação é reprovado. */
    REPROVACAO,
    MEDIA,
    FREQUENCIA,
    /** Mais de uma nota abaixo da média. */
    BAIXO,
    /** Falta nota em avaliação que os colegas já têm. */
    PENDENTES
  }

  /**
   * @param frequencia do ano, no idioma; {@code null} sem aulas ou sem permissão de vê-la
   * @param motivos nunca vazio
   */
  public record EmRisco(
      AlunoResumo aluno,
      TurmaNoLivro turma,
      BigDecimal media,
      Double frequencia,
      List<Motivo> motivos,
      int baixas,
      int pendentes) {}

  private record NaTurma(long alunoId, long turmaId) {}

  private final Quadros quadros;
  private final PainelDeFrequencia frequencia;
  private final CadastroDeAlunos alunos;

  Riscos(Quadros quadros, PainelDeFrequencia frequencia, CadastroDeAlunos alunos) {
    this.quadros = quadros;
    this.frequencia = frequencia;
    this.alunos = alunos;
  }

  /**
   * Os casos mais graves primeiro.
   *
   * @param l turmas ao alcance da pessoa; só as que estão em curso entram na conta
   */
  public List<EmRisco> das(Collection<TurmaNoLivro> l, UsuarioAtual quem) {
    List<TurmaNoLivro> turmas = l.stream().filter(TurmaNoLivro::emCurso).toList();
    if (turmas.isEmpty()) return List.of();
    Map<NaTurma, Totais> noAno = new HashMap<>();
    if (quem.pode("frequencia:ver"))
      for (var a : frequencia.ver(null, null, quem).alunos())
        noAno.put(new NaTurma(a.id(), a.turmaId()), a.totais());
    Quadro q = quadros.de(turmas);
    Set<Long> ids = turmas.stream().flatMap(t -> t.alunos().stream()).collect(Collectors.toSet());
    Map<Long, AlunoResumo> pessoas = alunos.achar(ids);
    List<EmRisco> r = new ArrayList<>();
    for (TurmaNoLivro t : turmas)
      for (long id : t.alunos()) {
        Totais f = noAno.getOrDefault(new NaTurma(id, t.turmaId()), Totais.NENHUM);
        EmRisco x = analisar(t, q, pessoas.get(id), f);
        if (!x.motivos.isEmpty()) r.add(x);
      }
    Collator alfabetica = Collator.getInstance(Locale.of("pt", "BR"));
    r.sort(
        Comparator.comparing((EmRisco x) -> x.motivos.getFirst())
            .thenComparing(x -> -x.motivos.size())
            .thenComparing(x -> x.aluno.nome(), alfabetica));
    return r;
  }

  private static EmRisco analisar(TurmaNoLivro t, Quadro q, AlunoResumo aluno, Totais f) {
    Set<Motivo> m = EnumSet.noneOf(Motivo.class);
    if (f.alerta()) m.add(Motivo.FREQUENCIA);
    if (t.esquemaId() == null)
      return new EmRisco(aluno, t, null, f.percentual(), List.copyOf(m), 0, 0);
    BigDecimal minima = q.regras(t).mediaMinima();
    List<ResultadoProva> provas = new ArrayList<>();
    int baixas = 0;
    int pendentes = 0;
    for (String p : q.provas(t)) {
      List<DoAluno> criterios = q.doAluno(t, aluno.id(), p);
      ResultadoProva r = q.julgar(t, aluno.id(), p, criterios);
      provas.add(r);
      if (r.dispensada()) continue;
      for (DoAluno c : criterios) {
        baixas += baixas(q, c, aluno.id(), minima);
        pendentes += pendentes(q, c, aluno.id());
      }
    }
    ResultadoLivro livro = Calculo.livro(provas);
    if (livro.situacao() == SituacaoLivro.EM_RECUPERACAO) m.add(Motivo.REPROVACAO);
    if (livro.media() != null && livro.media().compareTo(minima) < 0) m.add(Motivo.MEDIA);
    if (baixas > 1) m.add(Motivo.BAIXO);
    if (pendentes > 0) m.add(Motivo.PENDENTES);
    return new EmRisco(aluno, t, livro.media(), f.percentual(), List.copyOf(m), baixas, pendentes);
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

  private static int pendentes(Quadro q, DoAluno c, long alunoId) {
    if (q.pelasTarefas(c, alunoId)) return 0;
    return (int)
        c.avaliacoes().stream().filter(a -> q.temNotas(a) && q.nota(a, alunoId).isEmpty()).count();
  }

  private static boolean abaixo(BigDecimal valor, BigDecimal maximo, BigDecimal media) {
    return valor != null
        && valor.multiply(BigDecimal.valueOf(100)).compareTo(media.multiply(maximo)) < 0;
  }
}
