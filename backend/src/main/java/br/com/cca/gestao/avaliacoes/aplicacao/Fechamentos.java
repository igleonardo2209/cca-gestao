package br.com.cca.gestao.avaliacoes.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.alunos.aplicacao.Percursos;
import br.com.cca.gestao.anoletivo.aplicacao.AnosLetivos;
import br.com.cca.gestao.avaliacoes.dominio.Calculo;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoLivro;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.ResultadoProva;
import br.com.cca.gestao.avaliacoes.dominio.Calculo.SituacaoLivro;
import br.com.cca.gestao.avaliacoes.dominio.Fechamento;
import br.com.cca.gestao.avaliacoes.dominio.Fechamento.Acao;
import br.com.cca.gestao.avaliacoes.dominio.Fechamento.Etapa;
import br.com.cca.gestao.avaliacoes.dominio.Fechamento.Passo;
import br.com.cca.gestao.avaliacoes.dominio.Fechamento.Resultado;
import br.com.cca.gestao.avaliacoes.infra.FechamentoRepository;
import br.com.cca.gestao.avaliacoes.infra.Notas;
import br.com.cca.gestao.avaliacoes.infra.Resultados;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.LivroResumo;
import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.auditoria.CampoAuditado;
import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.frequencia.aplicacao.Totais;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import br.com.cca.gestao.turmas.aplicacao.MudancaDeLivro;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** O fim de um livro: professor finaliza, coordenação revisa e direção confirma. */
@Service
@Transactional
public class Fechamentos {
  private static final String REABRIR = "notas:reabrir";

  /**
   * @param resultado previsto até a confirmação; {@code null} enquanto faltar nota
   * @param faltam provas obrigatórias com nota faltando
   */
  public record AlunoNoFechamento(
      long id, String nome, BigDecimal media, Resultado resultado, List<String> faltam) {}

  /** O que a direção escolheu para a turma no último livro infantil. */
  public record Destino(Long livroId, boolean encerrar) {
    boolean vazio() {
      return livroId == null && !encerrar;
    }
  }

  public record Opcao(long id, String nome) {}

  /**
   * @param destinos só na confirmação do último livro infantil: para onde a turma pode ir se não
   *     encerrar
   * @param passado a turma já está em outro livro
   * @param semResultado a turma terminou sem passar pelo fechamento
   * @param conferir já estavam em outro caminho quando o resultado mudou: o livro deles não foi
   *     alterado
   * @param acao a próxima etapa, quando o cargo permite
   */
  public record Visto(
      Etapa etapa,
      Passo finalizada,
      Passo revisada,
      Passo confirmada,
      boolean reaberta,
      boolean passado,
      boolean semResultado,
      String livro,
      String proximo,
      List<Opcao> destinos,
      List<AlunoNoFechamento> alunos,
      List<String> conferir,
      Acao acao,
      boolean podeReabrir) {}

  public record TurmaNoAno(
      String chave,
      String nome,
      String livro,
      String professor,
      Etapa etapa,
      boolean semAvaliacao,
      long aprovados,
      long reprovados,
      long pendentes) {}

  public record DetalheAno(int ano, LocalDate inicio, LocalDate fim, List<TurmaNoAno> turmas) {}

  private final LivrosDasTurmas livros;
  private final Quadros quadros;
  private final LeituraDeNotas leitura;
  private final Trava trava;
  private final FechamentoRepository fechamentos;
  private final Resultados resultados;
  private final Notas notas;
  private final MudancaDeLivro mudanca;
  private final Percursos percursos;
  private final AnosLetivos anos;
  private final Movimentos movimentos;
  private final Auditoria auditoria;
  private final Fila fila;
  private final Avisos avisos;
  private final Catalogo catalogo;

  Fechamentos(
      LivrosDasTurmas livros,
      Quadros quadros,
      LeituraDeNotas leitura,
      Trava trava,
      FechamentoRepository fechamentos,
      Resultados resultados,
      Notas notas,
      MudancaDeLivro mudanca,
      Percursos percursos,
      AnosLetivos anos,
      Movimentos movimentos,
      Auditoria auditoria,
      Fila fila,
      Avisos avisos,
      Catalogo catalogo) {
    this.catalogo = catalogo;
    this.avisos = avisos;
    this.livros = livros;
    this.quadros = quadros;
    this.leitura = leitura;
    this.trava = trava;
    this.fechamentos = fechamentos;
    this.resultados = resultados;
    this.notas = notas;
    this.mudanca = mudanca;
    this.percursos = percursos;
    this.anos = anos;
    this.movimentos = movimentos;
    this.auditoria = auditoria;
    this.fila = fila;
  }

  @Transactional(readOnly = true)
  public Visto ver(String chave, UsuarioAtual quem) {
    TurmaNoLivro t = livros.visivel(chave, LeituraDeNotas.VER, quem);
    Fechamento f = trava.fechamento(t.turmaId(), t.ciclo());
    List<AlunoNoFechamento> alunos = alunos(t, quadros.de(t));
    Acao acao = acao(t, f, quem).orElse(null);
    return new Visto(
        f.etapa(),
        f.finalizada(),
        f.revisada(),
        f.confirmada(),
        f.reaberta(),
        t.passado(),
        !Trava.emAberto(t, f) && f.etapa() != Etapa.CONFIRMADA,
        t.livro(),
        t.proximo(),
        acao == Acao.CONFIRMAR && pedeDestino(t, alunos)
            ? destinos(t).map(l -> new Opcao(l.id(), l.nome())).toList()
            : null,
        alunos,
        f.conferir(),
        acao,
        f.etapa() != Etapa.ABERTA && quem.pode(REABRIR));
  }

  /** Quem termina o livro com alguma prova em recuperação é reprovado. */
  private List<AlunoNoFechamento> alunos(TurmaNoLivro t, Quadro q) {
    if (t.esquemaId() == null) return List.of();
    List<String> provas = q.provas(t);
    return leitura.pessoas(t.alunos()).stream().map(a -> aluno(t, q, provas, a)).toList();
  }

  private static AlunoNoFechamento aluno(
      TurmaNoLivro t, Quadro q, List<String> provas, AlunoResumo a) {
    List<ResultadoProva> porProva = q.resultados(t, a.id());
    ResultadoLivro r = Calculo.livro(porProva);
    Resultado resultado = null;
    if (!r.parcial())
      resultado =
          r.situacao() == SituacaoLivro.EM_RECUPERACAO ? Resultado.REPROVADO : Resultado.APROVADO;
    return new AlunoNoFechamento(
        a.id(),
        a.nome(),
        r.media(),
        resultado,
        IntStream.range(0, provas.size())
            .filter(i -> !porProva.get(i).completa() && !porProva.get(i).dispensada())
            .mapToObj(provas::get)
            .toList());
  }

  private boolean permite(TurmaNoLivro t, Fechamento f, Acao a, UsuarioAtual quem) {
    return livros.alcanca(t, a.permissao, quem) && (!f.reaberta() || quem.pode(REABRIR));
  }

  /** O que a pessoa pode fazer agora. Depois de reaberta, só coordenação e direção recomeçam. */
  private Optional<Acao> acao(TurmaNoLivro t, Fechamento f, UsuarioAtual quem) {
    if (t.esquemaId() == null || !Trava.emAberto(t, f)) return Optional.empty();
    for (Acao a : Acao.values())
      if (a.de == f.etapa()) return permite(t, f, a, quem) ? Optional.of(a) : Optional.empty();
    return Optional.empty();
  }

  /** A coleção infantil acabou com aprovados: a direção diz se a turma continua em outra. */
  private boolean pedeDestino(TurmaNoLivro t, List<AlunoNoFechamento> alunos) {
    return t.emCurso()
        && t.proximoId() == null
        && catalogo.livros().get(t.livroId()).infantil()
        && alunos.stream().anyMatch(a -> a.resultado == Resultado.APROVADO);
  }

  private Stream<LivroResumo> destinos(TurmaNoLivro t) {
    return catalogo.livros().values().stream()
        .filter(l -> l.disponivel() && l.idiomaId() == t.idiomaId() && l.id() != t.livroId())
        .sorted(Comparator.comparing(LivroResumo::id));
  }

  /** O último livro infantil só fecha com a escolha feita. */
  private TurmaNoLivro escolher(TurmaNoLivro t, List<AlunoNoFechamento> alunos, Destino d) {
    if (!pedeDestino(t, alunos)) {
      // A sequência mudou com a janela aberta: o que a pessoa leu já não vale.
      if (!d.vazio()) throw new Falha(409, "conflito");
      return t;
    }
    if (d.vazio()) throw new Falha(409, "fechamento_sem_destino");
    if (d.livroId == null) return t;
    Falha.exigir(!d.encerrar);
    return t.seguindoPara(
        destinos(t).filter(l -> l.id() == d.livroId).findFirst().orElseThrow(Falha::invalido));
  }

  public Visto avancar(String chave, Acao acao, Destino destino, UsuarioAtual quem) {
    fila.entrar();
    TurmaNoLivro t = livros.visivel(chave, LeituraDeNotas.VER, quem);
    Fechamento f = trava.fechamento(t.turmaId(), t.ciclo());
    if (!livros.alcanca(t, acao.permissao, quem)) throw new Falha(403, "sem_permissao");
    if (t.esquemaId() == null) throw new Falha(409, "sem_avaliacao");
    if (!Trava.emAberto(t, f)) throw new Falha(409, "turma_encerrada");
    if (f.etapa() != acao.de) throw new Falha(409, "conflito");
    if (!permite(t, f, acao, quem)) throw new Falha(403, "sem_permissao");
    // Confere em todas as etapas: um aluno pode ter entrado na turma depois da anterior.
    Quadro q = quadros.de(t);
    List<AlunoNoFechamento> l = alunos(t, q);
    if (l.isEmpty()) throw new Falha(409, "fechamento_sem_alunos");
    long faltam = l.stream().filter(a -> a.resultado == null).count();
    if (faltam > 0) throw new Falha(409, "fechamento_pendente", Map.of("n", faltam));

    if (acao == Acao.CONFIRMAR) t = escolher(t, l, destino);

    Etapa antes = f.etapa();
    f.avancar(acao, quem.nome());
    anotar(t, "FECHAMENTO_" + acao, Map.of("livro", t.livro()), quem);
    auditar(t, antes, f.etapa(), null);
    avisos.darBaixa(chave(t));
    if (acao == Acao.CONFIRMAR) {
      f.aConferir(confirmar(t, q, f, l, quem));
      // A turma pode já estar no livro seguinte: o aviso abre o que terminou.
      avisarTitular(t, "RESULTADO", livros.da(t.turmaId()).get(t.ciclo() - 1).chave(), quem);
    } else {
      Acao seguinte = Acao.values()[acao.ordinal() + 1];
      avisos.aQuemPode(
          seguinte.permissao,
          new Aviso(
              Aviso.Tipo.APROVACAO,
              "NOTAS_" + seguinte,
              dados(t),
              "/avaliacoes/" + t.chave(),
              chave(t)),
          quem);
    }
    fechamentos.saveAndFlush(f);
    // Confirmado, o endereço da turma já aponta para o próximo livro.
    return ver(chave, quem);
  }

  /**
   * @return quem já tinha seguido outro caminho quando o resultado mudou
   */
  private List<String> confirmar(
      TurmaNoLivro t, Quadro q, Fechamento f, List<AlunoNoFechamento> alunos, UsuarioAtual quem) {
    int ano = Datas.hoje().getYear();
    List<String> conferir = new ArrayList<>();
    for (AlunoNoFechamento a : alunos) {
      Totais p = q.frequencia(t, a.id);
      resultados.gravar(
          new Resultados.Foto(
              t.turmaId(),
              t.ciclo(),
              a.id,
              ano,
              t.idioma(),
              t.livro(),
              t.nivel(),
              t.professor(),
              a.media,
              p.presencas(),
              p.faltas(),
              p.justificadas(),
              a.resultado,
              quem.nome()));
      if (f.antes().get(a.id) == a.resultado) continue;
      percursos.anotar(
          a.id, a.resultado.name(), Map.of("livro", t.livro(), "ano", String.valueOf(ano)), quem);
      if (t.emCurso()) levar(t, a);
      else if (!corrigir(t, a, quem)) conferir.add(a.nome);
    }
    if (t.emCurso()) seguir(t, alunos, quem);
    return conferir;
  }

  /** Ninguém passou: a turma refaz o livro junta. Sem próximo livro, o curso acabou. */
  private void seguir(TurmaNoLivro t, List<AlunoNoFechamento> alunos, UsuarioAtual quem) {
    List<Long> reprovados =
        alunos.stream()
            .filter(a -> a.resultado == Resultado.REPROVADO)
            .map(AlunoNoFechamento::id)
            .toList();
    if (reprovados.size() == alunos.size())
      mudanca.seguir(t.turmaId(), t.livroId(), List.of(), quem);
    else if (t.proximoId() != null) mudanca.seguir(t.turmaId(), t.proximoId(), reprovados, quem);
    else mudanca.encerrar(t.turmaId(), quem);
  }

  private static long destino(TurmaNoLivro t, Resultado r) {
    return r == Resultado.APROVADO && t.proximoId() != null ? t.proximoId() : t.livroId();
  }

  private static boolean conclui(TurmaNoLivro t, Resultado r) {
    return r == Resultado.APROVADO && t.proximoId() == null;
  }

  /** Aprovado vai para o próximo livro, ou conclui a sequência; reprovado fica no mesmo. */
  private void levar(TurmaNoLivro t, AlunoNoFechamento a) {
    percursos.levar(a.id, t.idiomaId(), destino(t, a.resultado), conclui(t, a.resultado));
  }

  /**
   * O resultado mudou depois de reaberto: ajusta o livro do aluno, se ele ainda não seguiu outro
   * caminho.
   *
   * @return falso quando não mexeu
   */
  private boolean corrigir(TurmaNoLivro t, AlunoNoFechamento a, UsuarioAtual quem) {
    Percursos.Percurso p = percursos.de(a.id, t.idiomaId());
    if (!p.interrompido()
        && p.livroId() == destino(t, a.resultado)
        && p.concluido() == conclui(t, a.resultado)) return true;
    var lugar = mudanca.lugar(a.id, t.idiomaId());
    // Está na mesma turma, já no livro seguinte e ainda sem notas: sai dela e volta ao anterior.
    boolean soSeguiu =
        lugar.isPresent()
            && lugar.get().turmaId() == t.turmaId()
            && !notas.tem(a.id, t.turmaId(), lugar.get().ciclo());
    boolean noCaminho = p.livroId() == t.livroId() || Objects.equals(p.livroId(), t.proximoId());
    if ((lugar.isPresent() && !soSeguiu) || p.interrompido() || !noCaminho) return false;
    if (soSeguiu) mudanca.desfazerIda(a.id, t.idiomaId(), quem);
    levar(t, a);
    return true;
  }

  /** Volta ao começo. Depois de confirmada, os alunos ficam onde estão até a nova confirmação. */
  public Visto reabrir(String chave, String motivo, UsuarioAtual quem) {
    fila.entrar();
    TurmaNoLivro t = livros.visivel(chave, LeituraDeNotas.VER, quem);
    if (!livros.alcanca(t, REABRIR, quem)) throw new Falha(403, "sem_permissao");
    String texto = motivo.strip();
    Falha.exigir(!texto.isEmpty());
    Fechamento f = trava.fechamento(t.turmaId(), t.ciclo());
    Etapa antes = f.etapa();
    if (antes == Etapa.ABERTA) throw new Falha(409, "conflito");
    f.reabrir(resultados.retirar(t.turmaId(), t.ciclo()));
    fechamentos.saveAndFlush(f);
    anotar(t, "FECHAMENTO_REABERTO", Map.of("livro", t.livro(), "motivo", texto), quem);
    auditar(t, antes, f.etapa(), texto);
    avisos.darBaixa(chave(t));
    avisarTitular(t, "NOTAS_REABERTAS", t.chave(), quem);
    return ver(chave, quem);
  }

  /** Livros fechados naquele ano e, no ano corrente, também os que estão em andamento. */
  @Transactional(readOnly = true)
  public DetalheAno ano(int ano, UsuarioAtual quem) {
    AnosLetivos.Visto a =
        anos.listar().stream()
            .filter(x -> x.ano() == ano)
            .findFirst()
            .orElseThrow(Falha::naoEncontrado);
    if (!quem.pode(LeituraDeNotas.VER))
      return new DetalheAno(a.ano(), a.inicio(), a.fim(), List.of());
    List<TurmaNoLivro> l =
        trava.filtrar(livros.visiveis(LeituraDeNotas.VER, quem), (t, f) -> doAno(t, f, ano));
    Quadro q = quadros.de(l);
    return new DetalheAno(a.ano(), a.inicio(), a.fim(), l.stream().map(t -> noAno(t, q)).toList());
  }

  private static boolean doAno(TurmaNoLivro t, Fechamento f, int ano) {
    if (f.confirmada() != null) return f.confirmada().em().atZone(Datas.ZONA).getYear() == ano;
    return Trava.emAberto(t, f) && Datas.hoje().getYear() == ano;
  }

  private TurmaNoAno noAno(TurmaNoLivro t, Quadro q) {
    List<AlunoNoFechamento> alunos = alunos(t, q);
    return new TurmaNoAno(
        t.chave(),
        t.turma(),
        t.livro(),
        t.professor(),
        trava.fechamento(t.turmaId(), t.ciclo()).etapa(),
        t.esquemaId() == null,
        alunos.stream().filter(x -> x.resultado == Resultado.APROVADO).count(),
        alunos.stream().filter(x -> x.resultado == Resultado.REPROVADO).count(),
        alunos.stream().filter(x -> x.resultado == null).count());
  }

  private void anotar(TurmaNoLivro t, String tipo, Map<String, String> dados, UsuarioAtual quem) {
    movimentos.anotar(Movimentos.Ficha.TURMA, t.turmaId(), tipo, dados, quem.nome());
  }

  private static String chave(TurmaNoLivro t) {
    return "fechamento:" + t.turmaId() + ":" + t.ciclo();
  }

  private static Map<String, String> dados(TurmaNoLivro t) {
    return Map.of("turma", t.turma(), "livro", t.livro());
  }

  private void avisarTitular(TurmaNoLivro t, String texto, String livro, UsuarioAtual quem) {
    avisos.aEquipe(
        List.of(t.professorId()),
        new Aviso(Aviso.Tipo.REGISTRO, texto, dados(t), "/avaliacoes/" + livro),
        quem);
  }

  private void auditar(TurmaNoLivro t, Etapa de, Etapa para, String motivo) {
    List<CampoAuditado> campos = new ArrayList<>();
    campos.add(new CampoAuditado("fechamento", de.name(), para.name(), null));
    if (motivo != null) campos.add(new CampoAuditado("motivo", "", motivo, null));
    auditoria.registrar(
        Auditoria.Acao.ALTEROU,
        new Auditavel.Registro(
            "avaliacoes",
            "fechamento",
            t.turmaId() + "-" + t.ciclo(),
            null,
            null,
            t.turma(),
            "/avaliacoes/" + t.chave()),
        campos);
  }
}
