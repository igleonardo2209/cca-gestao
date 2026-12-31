package br.com.cca.gestao.avaliacoes.aplicacao;

import br.com.cca.gestao.anoletivo.aplicacao.AnosLetivos;
import br.com.cca.gestao.avaliacoes.aplicacao.LeituraDeNotas.DivisaoVista;
import br.com.cca.gestao.avaliacoes.aplicacao.LeituraDeNotas.Lancamento;
import br.com.cca.gestao.avaliacoes.aplicacao.LeituraDeNotas.Parte;
import br.com.cca.gestao.avaliacoes.aplicacao.LeituraDeNotas.Recuperavel;
import br.com.cca.gestao.avaliacoes.aplicacao.Quadro.Avaliacao;
import br.com.cca.gestao.avaliacoes.aplicacao.Quadro.DoAluno;
import br.com.cca.gestao.avaliacoes.dominio.AvaliacaoDaTurma;
import br.com.cca.gestao.avaliacoes.infra.AvaliacaoRepository;
import br.com.cca.gestao.avaliacoes.infra.Notas;
import br.com.cca.gestao.avaliacoes.infra.Notas.Nota;
import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.auditoria.CampoAuditado;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Decimais;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Tudo o que muda notas. Cada gravação confere tudo antes: ou vale inteira, ou nada muda. */
@Service
@Transactional
public class LancamentoDeNotas {
  private static final BigDecimal CEM = BigDecimal.valueOf(100);
  private static final BigDecimal MAIOR_MAXIMO = BigDecimal.valueOf(1000);

  /**
   * @param avaliacaoId {@code null} na avaliação padrão, que ainda não existe
   * @param anterior o que a tela mostrava: se outra pessoa mudou antes, a gravação é recusada
   */
  public record NotaEnviada(
      Long avaliacaoId, String criterio, long alunoId, BigDecimal anterior, BigDecimal valor) {}

  private record Conferida(NotaEnviada n, Avaliacao avaliacao, List<Nota> atual) {}

  /** A prova que está sendo mudada, já com a permissão conferida. */
  private record Aberta(TurmaNoLivro turma, Quadro quadro, String prova) {}

  private final LivrosDasTurmas livros;
  private final Quadros quadros;
  private final LeituraDeNotas leitura;
  private final Trava trava;
  private final AvaliacaoRepository avaliacoes;
  private final Notas notas;
  private final AnosLetivos anos;
  private final Movimentos movimentos;
  private final Auditoria auditoria;
  private final Fila fila;

  LancamentoDeNotas(
      LivrosDasTurmas livros,
      Quadros quadros,
      LeituraDeNotas leitura,
      Trava trava,
      AvaliacaoRepository avaliacoes,
      Notas notas,
      AnosLetivos anos,
      Movimentos movimentos,
      Auditoria auditoria,
      Fila fila) {
    this.livros = livros;
    this.quadros = quadros;
    this.leitura = leitura;
    this.trava = trava;
    this.avaliacoes = avaliacoes;
    this.notas = notas;
    this.anos = anos;
    this.movimentos = movimentos;
    this.auditoria = auditoria;
    this.fila = fila;
  }

  private Aberta abrir(String chave, int n, UsuarioAtual quem) {
    fila.entrar();
    TurmaNoLivro t = livros.visivel(chave, LeituraDeNotas.LANCAR, quem);
    if (t.esquemaId() == null) throw new Falha(409, "sem_avaliacao");
    Quadro q = quadros.de(t);
    String prova = LeituraDeNotas.prova(q, t, n);
    trava
        .motivo(t, quem)
        .ifPresent(f -> {
          throw f;
        });
    return new Aberta(t, q, prova);
  }

  private Aberta abrirDividida(String chave, int n, UsuarioAtual quem) {
    Aberta x = abrir(chave, n, quem);
    if (x.quadro.semDivisao(x.turma, x.prova)) throw new Falha(409, "sem_divisao");
    return x;
  }

  // ── Notas ──

  public Lancamento lancar(String chave, int n, List<NotaEnviada> enviadas, UsuarioAtual quem) {
    Aberta x = abrirDividida(chave, n, quem);
    Map<String, Long> criadas = new HashMap<>();
    for (Conferida c : conferir(x, enviadas)) {
      NotaEnviada e = c.n;
      if (Decimais.iguais(e.valor, e.anterior)) continue;
      long id =
          c.avaliacao.id() != null
              ? c.avaliacao.id()
              : criadas.computeIfAbsent(
                  c.avaliacao.criterio(),
                  k -> criar(x, comData(c.avaliacao.dados(), Datas.hoje()), quem));
      if (e.valor == null) notas.apagar(id, e.alunoId, 0);
      else notas.gravar(new Nota(id, e.alunoId, 0, e.valor, Datas.hoje()));
      auditar(x.turma, id, c.avaliacao.dados().nome(), e.alunoId, "nota", e.anterior, e.valor);
      // Trocar a nota da conta pela do professor, ou voltar a ela, também é alteração.
      BigDecimal conta =
          x.quadro.doAluno(x.turma, e.alunoId, x.prova).stream()
              .filter(d -> d.criterio().nome().equals(e.criterio))
              .map(DoAluno::calculada)
              .filter(java.util.Objects::nonNull)
              .findFirst()
              .orElse(null);
      if (e.anterior != null || conta != null)
        notas.alterada(
            id,
            e.alunoId,
            0,
            e.anterior != null ? e.anterior : conta,
            e.valor != null ? e.valor : conta,
            quem.nome());
    }
    return leitura.lancamento(chave, n, quem);
  }

  private static List<Conferida> conferir(Aberta x, List<NotaEnviada> enviadas) {
    Set<Long> alunos = Set.copyOf(x.turma.alunos());
    List<Avaliacao> daProva = x.quadro.avaliacoes(x.turma, x.prova);
    Set<List<Object>> repetidas = new HashSet<>();
    List<Conferida> l = new ArrayList<>();
    for (NotaEnviada n : enviadas) {
      Falha.exigir(repetidas.add(List.of(String.valueOf(n.avaliacaoId), n.criterio, n.alunoId)));
      Avaliacao a =
          daProva.stream()
              .filter(y ->
                  java.util.Objects.equals(y.id(), n.avaliacaoId)
                      && y.criterio().equals(n.criterio))
              .findFirst()
              .orElseThrow(() -> new Falha(409, "conflito"));
      if (!alunos.contains(n.alunoId)) throw new Falha(409, "conflito");
      if (a.thematicId() != null) throw daThematic();
      List<Nota> atual = x.quadro.nota(a, n.alunoId);
      BigDecimal gravada = atual.isEmpty() ? null : atual.getFirst().valor();
      if (!Decimais.iguais(gravada, n.anterior)) throw new Falha(409, "conflito");
      Falha.exigir(n.valor == null || Decimais.nota(n.valor, a.dados().maximo()));
      LocalDate data = a.dados().data();
      if (data != null && data.isAfter(Datas.hoje())) throw futura(a.dados().nome());
      if (n.valor == null && atual.size() > 1) throw new Falha(409, "nota_com_recuperacao");
      l.add(new Conferida(n, a, atual));
    }
    return l;
  }

  private static Falha daThematic() {
    return new Falha(409, "nota_da_thematic");
  }

  private static Falha futura(String nome) {
    return new Falha(409, "avaliacao_futura", Map.of("nome", nome));
  }

  // ── Recuperação ──

  public Lancamento recuperar(
      String chave,
      int n,
      long avaliacaoId,
      long alunoId,
      BigDecimal valor,
      LocalDate data,
      UsuarioAtual quem) {
    Aberta x = abrirDividida(chave, n, quem);
    Falha.exigir(x.turma.alunos().contains(alunoId));
    List<DoAluno> criterios = x.quadro.doAluno(x.turma, alunoId, x.prova);
    Recuperavel alvo =
        LeituraDeNotas.recuperaveis(
                x.quadro,
                x.turma,
                alunoId,
                criterios,
                x.quadro.julgar(x.turma, alunoId, x.prova, criterios))
            .stream()
            .filter(r -> r.avaliacaoId() == avaliacaoId)
            .findFirst()
            .orElseThrow(() -> new Falha(409, "sem_recuperacao"));
    Falha.exigir(Decimais.nota(valor, alvo.maximo()));
    Falha.exigir(!data.isAfter(Datas.hoje()) && anos.letivo(data));
    Avaliacao a = achar(criterios, avaliacaoId);
    int tentativa = x.quadro.nota(a, alunoId).size();
    notas.gravar(new Nota(avaliacaoId, alunoId, tentativa, valor, data));
    notas.alterada(avaliacaoId, alunoId, tentativa, null, valor, quem.nome());
    auditar(x.turma, avaliacaoId, a.dados().nome(), alunoId, "recuperacao", null, valor);
    return leitura.lancamento(chave, n, quem);
  }

  /** Desfaz a última recuperação, lançada por engano. */
  public Lancamento desfazer(
      String chave, int n, long avaliacaoId, long alunoId, UsuarioAtual quem) {
    Aberta x = abrirDividida(chave, n, quem);
    if (!x.turma.alunos().contains(alunoId)) throw Falha.naoEncontrado();
    Avaliacao a = achar(x.quadro.doAluno(x.turma, alunoId, x.prova), avaliacaoId);
    List<Nota> nota = a == null ? List.of() : x.quadro.nota(a, alunoId);
    if (nota.size() < 2) throw Falha.naoEncontrado();
    Nota ultima = nota.getLast();
    notas.apagar(avaliacaoId, alunoId, ultima.tentativa());
    notas.alterada(avaliacaoId, alunoId, ultima.tentativa(), ultima.valor(), null, quem.nome());
    auditar(x.turma, avaliacaoId, a.dados().nome(), alunoId, "recuperacao", ultima.valor(), null);
    return leitura.lancamento(chave, n, quem);
  }

  /** Só entre as que valem para o aluno: pode ser de outra turma, se ele trouxe a nota de lá. */
  private static Avaliacao achar(List<DoAluno> criterios, long avaliacaoId) {
    return criterios.stream()
        .flatMap(c -> c.avaliacoes().stream())
        .filter(a -> a.id() != null && a.id() == avaliacaoId)
        .findFirst()
        .orElse(null);
  }

  // ── Avaliações ──

  /**
   * @param padrao a pessoa está ajustando a avaliação padrão; sem isso, acrescenta outra ao lado
   */
  public Lancamento criar(
      String chave, int n, AvaliacaoDaTurma.Dados enviados, boolean padrao, UsuarioAtual quem) {
    Aberta x = abrirDividida(chave, n, quem);
    AvaliacaoDaTurma.Dados d = conferir(x, enviados);
    boolean vazio =
        x.quadro.gravadas(x.turma, x.prova).stream()
            .noneMatch(a -> a.criterio().equals(d.criterio()));
    if (padrao && !vazio) throw new Falha(409, "conflito");
    if (!padrao && vazio)
      criar(
          x,
          x.quadro.criterios(x.turma, x.prova).stream()
              .filter(c -> c.nome().equals(d.criterio()))
              .map(c -> Quadro.padrao(c).dados())
              .findFirst()
              .orElseThrow(),
          quem);
    criar(x, d, quem);
    return leitura.lancamento(chave, n, quem);
  }

  public Lancamento editar(
      String chave, int n, long id, AvaliacaoDaTurma.Dados enviados, UsuarioAtual quem) {
    Aberta x = abrirDividida(chave, n, quem);
    AvaliacaoDaTurma a = daProva(x, id);
    if (a.thematicId() != null) throw daThematic();
    AvaliacaoDaTurma.Dados d = conferir(x, enviados);
    List<Nota> dela =
        notas.das(List.of(a.turmaId())).stream().filter(y -> y.avaliacaoId() == id).toList();
    if (!dela.isEmpty()) {
      if (!d.criterio().equals(a.dados().criterio())) throw new Falha(409, "avaliacao_com_notas");
      if (d.data() != null && d.data().isAfter(Datas.hoje())) throw futura(a.dados().nome());
      BigDecimal maior = dela.stream().map(Nota::valor).reduce(BigDecimal.ZERO, BigDecimal::max);
      if (d.maximo().compareTo(maior) < 0)
        throw new Falha(409, "maximo_menor_que_nota", Map.of("nota", Decimais.limpo(maior)));
    }
    a.mudar(d);
    avaliacoes.flush();
    return leitura.lancamento(chave, n, quem);
  }

  public Lancamento excluir(String chave, int n, long id, UsuarioAtual quem) {
    Aberta x = abrirDividida(chave, n, quem);
    AvaliacaoDaTurma a = daProva(x, id);
    if (a.thematicId() != null) throw daThematic();
    if (x.quadro.gravadas(x.turma, x.prova).stream()
        .anyMatch(y -> y.id() == id && x.quadro.temNotas(y)))
      throw new Falha(409, "avaliacao_com_notas");
    avaliacoes.delete(a);
    avaliacoes.flush();
    return leitura.lancamento(chave, n, quem);
  }

  private AvaliacaoDaTurma daProva(Aberta x, long id) {
    return avaliacoes
        .findById(id)
        .filter(a ->
            a.turmaId() == x.turma.turmaId()
                && a.ciclo() == x.turma.ciclo()
                && a.prova().equals(x.prova))
        .orElseThrow(Falha::naoEncontrado);
  }

  private AvaliacaoDaTurma.Dados conferir(Aberta x, AvaliacaoDaTurma.Dados d) {
    String nome = d.nome().strip();
    Falha.exigir(!nome.isEmpty());
    Falha.exigir(
        x.quadro.criterios(x.turma, x.prova).stream().anyMatch(c -> c.nome().equals(d.criterio())));
    Falha.exigir(d.maximo().signum() > 0 && Decimais.nota(d.maximo(), MAIOR_MAXIMO));
    Falha.exigir(d.peso().signum() > 0 && Decimais.nota(d.peso(), CEM));
    Falha.exigir(d.data() == null || anos.letivo(d.data()));
    return new AvaliacaoDaTurma.Dados(
        d.criterio(), nome, d.descricao().strip(), d.data(), d.maximo(), d.peso());
  }

  private long criar(Aberta x, AvaliacaoDaTurma.Dados d, UsuarioAtual quem) {
    TurmaNoLivro t = x.turma;
    return avaliacoes
        .saveAndFlush(
            new AvaliacaoDaTurma(t.turmaId(), t.ciclo(), x.prova, d, quemLanca(t, quem), null))
        .id();
  }

  /** Quem dá a aula; nos outros casos, o titular. */
  long quemLanca(TurmaNoLivro t, UsuarioAtual quem) {
    return livros.daAula(t, quem.colaboradorId()) ? quem.colaboradorId() : t.professorId();
  }

  private static AvaliacaoDaTurma.Dados comData(AvaliacaoDaTurma.Dados d, LocalDate data) {
    return new AvaliacaoDaTurma.Dados(
        d.criterio(), d.nome(), d.descricao(), data, d.maximo(), d.peso());
  }

  // ── Divisão dos pontos ──

  /** O livro deixa pontos livres: em cada prova, o professor diz quanto vale cada parte. */
  public Lancamento dividir(String chave, int n, List<Parte> partes, UsuarioAtual quem) {
    Aberta x = abrir(chave, n, quem);
    DivisaoVista d = LeituraDeNotas.divisao(x.quadro, x.turma, x.prova);
    Falha.exigir(d != null);
    if (!d.podeMudar()) throw new Falha(409, "divisao_com_notas");
    Map<String, BigDecimal> pontos = new LinkedHashMap<>();
    BigDecimal total = d.fixos();
    for (Parte p : partes) {
      Falha.exigir(Decimais.nota(p.pontos(), CEM));
      Falha.exigir(pontos.put(p.criterio(), p.pontos()) == null);
      total = total.add(p.pontos());
    }
    Falha.exigir(
        pontos
            .keySet()
            .equals(d.partes().stream().map(Parte::criterio).collect(Collectors.toSet())));
    Falha.exigir(total.compareTo(CEM) == 0);
    notas.dividir(x.turma.turmaId(), x.turma.ciclo(), x.prova, pontos);
    movimentos.anotar(
        Movimentos.Ficha.TURMA,
        x.turma.turmaId(),
        "DIVISAO",
        Map.of(
            "unidades",
            x.prova,
            "partes",
            pontos.entrySet().stream()
                .map(p ->
                    p.getKey()
                        + " "
                        + Decimais.limpo(p.getValue()).toPlainString().replace('.', ','))
                .collect(Collectors.joining(", "))),
        quem.nome());
    return leitura.lancamento(chave, n, quem);
  }

  void auditar(
      TurmaNoLivro t,
      long avaliacaoId,
      String avaliacao,
      long alunoId,
      String campo,
      BigDecimal de,
      BigDecimal para) {
    auditoria.registrar(
        de == null
            ? Auditoria.Acao.CRIOU
            : para == null ? Auditoria.Acao.EXCLUIU : Auditoria.Acao.ALTEROU,
        new Auditavel.Registro(
            "avaliacoes",
            "nota",
            avaliacaoId + "-" + alunoId,
            "alunos",
            alunoId,
            avaliacao,
            "/avaliacoes/" + t.chave()),
        List.of(new CampoAuditado(campo, Decimais.limpo(de), Decimais.limpo(para), null)));
  }
}
