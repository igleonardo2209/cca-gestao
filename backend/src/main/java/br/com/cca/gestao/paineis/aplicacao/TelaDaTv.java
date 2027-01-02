package br.com.cca.gestao.paineis.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.ImagemDosAlunos;
import br.com.cca.gestao.arquivos.aplicacao.Fotos;
import br.com.cca.gestao.calendario.aplicacao.Calendario;
import br.com.cca.gestao.champions.aplicacao.FormasDePontuar;
import br.com.cca.gestao.champions.aplicacao.Pontuacao;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Texto;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.paineis.dominio.AjusteTv;
import br.com.cca.gestao.paineis.infra.AjusteTvRepository;
import br.com.cca.gestao.paineis.infra.AvisoTvRepository;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import java.text.Collator;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Tudo o que a tela da recepção mostra, e nada além disso: qualquer visitante vê. */
@Service
@Transactional(readOnly = true)
public class TelaDaTv {
  private static final int DIAS_DE_EVENTOS = 90;
  private static final int MAX_EVENTOS = 12;

  /** Assunto interno da equipe não vai para a recepção. */
  private static final Set<String> INTERNOS = Set.of("REUNIAO_PEDAGOGICA", "PRAZO");

  private static final String ALUNOS = "alunos";
  private static final String EQUIPE = "equipe";

  /**
   * @param dono alunos ou equipe
   * @param nome só os dois primeiros
   * @param turma vazia para a equipe
   * @param idade quantos anos completa neste ano; {@code null} se a escola prefere não mostrar
   * @param foto versão dela; 0 sem foto ou, no aluno, sem autorização de imagem
   */
  public record Aniversariante(
      String dono,
      long id,
      String nome,
      String turma,
      String emoji,
      long foto,
      int dia,
      boolean hoje,
      Integer idade) {}

  public record Aviso(long id, String texto, LocalDate inicio) {}

  public record EventoNaTv(
      String tipo,
      String titulo,
      LocalDate inicio,
      LocalDate fim,
      String horaInicio,
      String horaFim) {}

  /**
   * @param placares por trimestre deste ano, e o geral
   */
  public record Tela(
      LocalDate hoje,
      AjusteTv.Dados ajustes,
      List<Aniversariante> aniversariantes,
      List<Aviso> avisos,
      List<EventoNaTv> eventos,
      List<FormasDePontuar.Forma> criterios,
      Map<String, Pontuacao.Placar> placares) {}

  private final AjusteTvRepository ajustes;
  private final AvisoTvRepository avisos;
  private final CadastroDeAlunos alunos;
  private final ImagemDosAlunos imagens;
  private final Equipe equipe;
  private final Fotos fotos;
  private final TurmasEmAula turmas;
  private final Calendario calendario;
  private final FormasDePontuar formas;
  private final Pontuacao pontuacao;

  TelaDaTv(
      AjusteTvRepository ajustes,
      AvisoTvRepository avisos,
      CadastroDeAlunos alunos,
      ImagemDosAlunos imagens,
      Equipe equipe,
      Fotos fotos,
      TurmasEmAula turmas,
      Calendario calendario,
      FormasDePontuar formas,
      Pontuacao pontuacao) {
    this.ajustes = ajustes;
    this.avisos = avisos;
    this.alunos = alunos;
    this.imagens = imagens;
    this.equipe = equipe;
    this.fotos = fotos;
    this.turmas = turmas;
    this.calendario = calendario;
    this.formas = formas;
    this.pontuacao = pontuacao;
  }

  public Tela ver(UsuarioAtual quem) {
    LocalDate hoje = Datas.hoje();
    AjusteTv.Dados ajuste = ajustes.findById(AjusteTv.UNICO).orElseThrow().dados();
    return new Tela(
        hoje,
        ajuste,
        aniversariantes(hoje, ajuste.idade()),
        avisos.findAllByOrderByInicioDescIdDesc().stream()
            .filter(a -> a.passaEm(hoje))
            .map(a -> new Aviso(a.id(), a.dados().texto(), a.dados().inicio()))
            .toList(),
        eventos(hoje, quem),
        formas.listar(),
        pontuacao.placares());
  }

  /** Só a foto de quem está na tela. */
  public byte[] foto(String dono, long id) {
    boolean naTela =
        aniversariantes(Datas.hoje(), false).stream()
            .anyMatch(a -> a.dono.equals(dono) && a.id == id && a.foto != 0);
    if (!naTela) throw Falha.naoEncontrado();
    return fotos.ler(dono.equals(ALUNOS) ? Fotos.Dono.ALUNO : Fotos.Dono.EQUIPE, id);
  }

  private List<Aniversariante> aniversariantes(LocalDate hoje, boolean comIdade) {
    int mes = hoje.getMonthValue();
    List<Aniversariante> l = new ArrayList<>();
    var doMes = alunos.aniversarios(mes);
    Map<Long, TurmaEmAula> lugar = new HashMap<>();
    for (TurmaEmAula t : turmas.todas())
      if (t.ativa())
        t.passagens().stream()
            .filter(p -> p.fim() == null)
            .forEach(p -> lugar.putIfAbsent(p.alunoId(), t));
    Map<Long, Long> autorizadas =
        imagens.fotosAutorizadas(doMes.stream().map(CadastroDeAlunos.Aniversario::id).toList());
    for (var a : doMes) {
      TurmaEmAula t = lugar.get(a.id());
      l.add(
          novo(
              ALUNOS,
              a.id(),
              a.nome(),
              a.nascimento(),
              t,
              autorizadas.getOrDefault(a.id(), 0L),
              hoje,
              comIdade));
    }
    var daEquipe =
        equipe.aniversarios().stream().filter(c -> c.nascimento().getMonthValue() == mes).toList();
    Map<Long, Long> versoes =
        fotos.versoes(Fotos.Dono.EQUIPE, daEquipe.stream().map(Equipe.Aniversario::id).toList());
    for (var c : daEquipe)
      l.add(
          novo(
              EQUIPE,
              c.id(),
              c.nome(),
              c.nascimento(),
              null,
              versoes.getOrDefault(c.id(), 0L),
              hoje,
              comIdade));
    l.sort(
        Comparator.comparingInt(Aniversariante::dia)
            .thenComparing(Aniversariante::nome, Collator.getInstance(Locale.of("pt", "BR"))));
    return l;
  }

  private static Aniversariante novo(
      String dono,
      long id,
      String nome,
      LocalDate nascimento,
      TurmaEmAula t,
      long foto,
      LocalDate hoje,
      boolean comIdade) {
    return new Aniversariante(
        dono,
        id,
        Texto.doisNomes(nome),
        t == null ? "" : t.nome(),
        t == null ? "" : t.emoji(),
        foto,
        nascimento.getDayOfMonth(),
        Datas.aniversario(nascimento, hoje),
        comIdade ? hoje.getYear() - nascimento.getYear() : null);
  }

  private List<EventoNaTv> eventos(LocalDate hoje, UsuarioAtual quem) {
    return calendario.entre(hoje, hoje.plusDays(DIAS_DE_EVENTOS), quem).stream()
        .filter(e -> e.geral() && !INTERNOS.contains(e.tipo()))
        .limit(MAX_EVENTOS)
        .map(e ->
            new EventoNaTv(e.tipo(), e.titulo(), e.inicio(), e.fim(), e.horaInicio(), e.horaFim()))
        .toList();
  }
}
