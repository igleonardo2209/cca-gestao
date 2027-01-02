package br.com.cca.gestao.avaliacoes.aplicacao;

import br.com.cca.gestao.avaliacoes.dominio.AvaliacaoDaTurma;
import br.com.cca.gestao.avaliacoes.infra.AvaliacaoRepository;
import br.com.cca.gestao.avaliacoes.infra.Notas;
import br.com.cca.gestao.avaliacoes.infra.Notas.Nota;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.CriterioDaProva;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Decimais;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Porta das notas para a Thematic Class: a soma dela é uma avaliação comum em cada unidade. */
@Service
@Transactional
public class NotasDaThematic {
  /**
   * @param jaTemNota recebe nota por outro caminho: no boletim vale a média
   */
  public record Unidade(String prova, BigDecimal pontos, boolean jaTemNota) {}

  /**
   * @param somas por aluno; vazio tira a Thematic Class do boletim
   */
  public record Lancada(
      long thematicId,
      String nome,
      LocalDate data,
      List<String> provas,
      Map<Long, BigDecimal> somas) {}

  private final LivrosDasTurmas livros;
  private final Quadros quadros;
  private final Trava trava;
  private final AvaliacaoRepository avaliacoes;
  private final Notas notas;
  private final LancamentoDeNotas lancamento;

  NotasDaThematic(
      LivrosDasTurmas livros,
      Quadros quadros,
      Trava trava,
      AvaliacaoRepository avaliacoes,
      Notas notas,
      LancamentoDeNotas lancamento) {
    this.livros = livros;
    this.quadros = quadros;
    this.trava = trava;
    this.avaliacoes = avaliacoes;
    this.notas = notas;
    this.lancamento = lancamento;
  }

  /** O critério do livro que recebe esta nota. O nome é o que a escola usa em todos os livros. */
  private static Optional<CriterioDaProva> criterio(Quadro q, TurmaNoLivro t, String prova) {
    if (q.semDivisao(t, prova)) return Optional.empty();
    return q.criterios(t, prova).stream()
        .filter(c -> c.nome().toLowerCase(Locale.ROOT).contains("thematic") && !c.tarefas())
        .findFirst();
  }

  /**
   * As unidades que dão pontos à Thematic Class, pela chave do livro da turma.
   *
   * @param alem a que está aberta na tela não conta como outra nota
   */
  @Transactional(readOnly = true)
  public Map<String, List<Unidade>> unidades(Collection<TurmaNoLivro> l, Long alem) {
    if (l.isEmpty()) return Map.of();
    Quadro q = quadros.de(l);
    return l.stream()
        .collect(
            Collectors.toMap(
                TurmaNoLivro::chave,
                t ->
                    q.provas(t).stream()
                        .flatMap(
                            p -> criterio(q, t, p).map(c -> unidade(q, t, p, c, alem)).stream())
                        .toList(),
                (a, b) -> a));
  }

  private static Unidade unidade(
      Quadro q, TurmaNoLivro t, String prova, CriterioDaProva c, Long alem) {
    boolean ja =
        q.gravadas(t, prova).stream()
            .filter(a -> a.criterio().equals(c.nome()))
            .filter(a -> a.thematicId() == null || !a.thematicId().equals(alem))
            .anyMatch(q::temNotas);
    return new Unidade(prova, Decimais.limpo(c.pontos()), ja);
  }

  /** Os livros em que a pessoa pode lançar nota agora. */
  @Transactional(readOnly = true)
  public Set<String> abertos(Collection<TurmaNoLivro> l, UsuarioAtual quem) {
    if (l.isEmpty() || !quem.pode(LeituraDeNotas.LANCAR)) return Set.of();
    Set<String> alcanca =
        livros.visiveis(LeituraDeNotas.LANCAR, quem).stream()
            .map(TurmaNoLivro::chave)
            .collect(Collectors.toSet());
    List<TurmaNoLivro> dela =
        l.stream().filter(t -> t.esquemaId() != null && alcanca.contains(t.chave())).toList();
    return trava.filtrar(dela, (t, f) -> Trava.motivo(f, t.emCurso(), quem).isEmpty()).stream()
        .map(TurmaNoLivro::chave)
        .collect(Collectors.toSet());
  }

  public void exigirAberto(TurmaNoLivro t, UsuarioAtual quem) {
    if (!livros.alcanca(t, LeituraDeNotas.LANCAR, quem)) throw new Falha(403, "sem_permissao");
    trava
        .motivo(t, quem)
        .ifPresent(f -> {
          throw f;
        });
  }

  /** Confere tudo antes de mudar, porque recuperação lançada não pode se perder. */
  public void levar(TurmaNoLivro t, Lancada x, UsuarioAtual quem) {
    List<String> provas = x.somas.isEmpty() ? List.of() : x.provas;
    Map<String, AvaliacaoDaTurma> ligadas =
        avaliacoes.findByThematicId(x.thematicId).stream()
            .collect(Collectors.toMap(AvaliacaoDaTurma::prova, a -> a));
    Set<Long> ids = ligadas.values().stream().map(AvaliacaoDaTurma::id).collect(Collectors.toSet());
    // Por avaliação e aluno; o número de tentativas diz se há recuperação.
    Map<List<Long>, List<Nota>> atuais =
        notas.das(List.of(t.turmaId())).stream()
            .filter(n -> ids.contains(n.avaliacaoId()))
            .collect(Collectors.groupingBy(n -> List.of(n.avaliacaoId(), n.alunoId())));
    Set<Long> saem = new HashSet<>();
    ligadas.values().stream()
        .filter(a -> !provas.contains(a.prova()))
        .forEach(a -> saem.add(a.id()));
    List<List<Nota>> perdidas =
        atuais.values().stream()
            .filter(l ->
                saem.contains(l.getFirst().avaliacaoId())
                    || !x.somas.containsKey(l.getFirst().alunoId()))
            .toList();
    if (perdidas.stream().anyMatch(l -> l.size() > 1)) throw new Falha(409, "nota_com_recuperacao");

    Map<Long, String> nomes = new HashMap<>();
    ligadas.values().forEach(a -> nomes.put(a.id(), a.dados().nome()));
    for (Nota n : perdidas.stream().map(List::getFirst).toList()) {
      notas.apagar(n.avaliacaoId(), n.alunoId(), 0);
      if (!saem.contains(n.avaliacaoId()))
        notas.alterada(n.avaliacaoId(), n.alunoId(), 0, n.valor(), null, quem.nome());
      lancamento.auditar(
          t, n.avaliacaoId(), nomes.get(n.avaliacaoId()), n.alunoId(), "nota", n.valor(), null);
    }
    avaliacoes.deleteAll(ligadas.values().stream().filter(a -> saem.contains(a.id())).toList());
    avaliacoes.flush();

    if (provas.isEmpty()) return;
    Quadro q = quadros.de(t);
    for (String prova : provas) {
      AvaliacaoDaTurma a = ligadas.get(prova);
      CriterioDaProva c = criterio(q, t, prova).orElseThrow(Falha::invalido);
      if (a == null)
        a =
            new AvaliacaoDaTurma(
                t.turmaId(),
                t.ciclo(),
                prova,
                dados(x, c.nome(), c.pontos()),
                lancamento.quemLanca(t, quem),
                x.thematicId);
      else a.mudar(dados(x, a.dados().criterio(), a.dados().maximo()));
      long id = avaliacoes.saveAndFlush(a).id();
      for (var soma : x.somas.entrySet()) {
        long aluno = soma.getKey();
        List<Nota> antes = atuais.getOrDefault(List.of(id, aluno), List.of());
        BigDecimal de = antes.isEmpty() ? null : antes.getFirst().valor();
        if (Decimais.iguais(de, soma.getValue())) continue;
        notas.gravar(new Nota(id, aluno, 0, soma.getValue(), Datas.hoje()));
        if (de != null) notas.alterada(id, aluno, 0, de, soma.getValue(), quem.nome());
        lancamento.auditar(t, id, x.nome, aluno, "nota", de, soma.getValue());
      }
    }
  }

  private static AvaliacaoDaTurma.Dados dados(Lancada x, String criterio, BigDecimal maximo) {
    return new AvaliacaoDaTurma.Dados(criterio, x.nome, "", x.data, maximo, BigDecimal.ONE);
  }
}
