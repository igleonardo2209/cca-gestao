package br.com.cca.gestao.champions.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.champions.aplicacao.PontosAutomaticos.Fonte;
import br.com.cca.gestao.champions.aplicacao.Pontuacao.Lancado;
import br.com.cca.gestao.champions.dominio.CriterioChampions;
import br.com.cca.gestao.champions.infra.CriterioChampionsRepository;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** De onde veio cada ponto, de todas as turmas, para qualquer cargo. */
@Service
@Transactional(readOnly = true)
public class HistoricoDosPontos {
  private static final String A_MAO = "A_MAO";

  public record TurmaComPontos(long id, String nome, String emoji, int pontos) {}

  /**
   * @param criterio vazio se a forma de pontuar foi removida
   * @param tipo {@code null} nas formas que a escola criou
   * @param origem CLUBE, THEMATIC ou A_MAO
   * @param por quem lançou à mão
   * @param rota endereço da origem, quando a pessoa pode abrir
   */
  public record Item(
      LocalDate data,
      long turmaId,
      String turma,
      String emoji,
      long criterioId,
      String criterio,
      String tipo,
      String origem,
      String tema,
      String por,
      String rota,
      List<String> alunos,
      int quantidade,
      int cada,
      int total) {}

  /**
   * @param turmas todas as ativas, com o mesmo total da classificação
   * @param itens do mais novo para o mais antigo
   */
  public record Historico(List<TurmaComPontos> turmas, List<Item> itens) {}

  private final Pontuacao pontuacao;
  private final CriterioChampionsRepository criterios;
  private final TurmasEmAula turmas;
  private final List<PontosAutomaticos> automaticos;

  HistoricoDosPontos(
      Pontuacao pontuacao,
      CriterioChampionsRepository criterios,
      TurmasEmAula turmas,
      List<PontosAutomaticos> automaticos) {
    this.pontuacao = pontuacao;
    this.criterios = criterios;
    this.turmas = turmas;
    this.automaticos = automaticos;
  }

  /**
   * @param periodo de 1 a 4, o trimestre deste ano; ou geral
   */
  public Historico ver(String periodo, UsuarioAtual quem) {
    if (!Pontuacao.PERIODOS.contains(periodo)) throw Falha.naoEncontrado();
    Map<Long, TurmaEmAula> ativas =
        turmas.todas().stream()
            .filter(TurmaEmAula::ativa)
            .collect(Collectors.toMap(TurmaEmAula::id, Function.identity()));
    List<Lancado> l =
        pontuacao.todos().stream()
            .filter(p -> ativas.containsKey(p.turmaId()))
            .filter(p -> Pontuacao.noPeriodo(p.semana(), periodo))
            .toList();
    Map<Long, Integer> somas =
        l.stream()
            .collect(
                Collectors.groupingBy(Lancado::turmaId, Collectors.summingInt(Lancado::total)));
    Map<Long, CriterioChampions> formas =
        criterios.findByRemovidoFalseOrderById().stream()
            .collect(Collectors.toMap(CriterioChampions::id, Function.identity()));
    Map<Long, AlunoResumo> nomes = pontuacao.nomes(l);
    // Todos veem os pontos; abrir o encontro ou a Thematic Class é só de quem os acompanha.
    Map<Fonte, Set<Long>> abertos = new EnumMap<>(Fonte.class);
    automaticos.forEach(a -> abertos.put(a.fonte(), a.abertosPara(quem)));
    return new Historico(
        ativas.values().stream()
            .map(
                t -> new TurmaComPontos(t.id(), t.nome(), t.emoji(), somas.getOrDefault(t.id(), 0)))
            .sorted(Comparator.comparing(TurmaComPontos::nome, Pontuacao.alfabetica()))
            .toList(),
        l.stream()
            .map(p -> item(p, ativas.get(p.turmaId()), formas.get(p.criterioId()), nomes, abertos))
            .sorted(
                Comparator.comparing(Item::data)
                    .reversed()
                    .thenComparing(Item::turma, Pontuacao.alfabetica()))
            .toList());
  }

  private static Item item(
      Lancado p,
      TurmaEmAula t,
      CriterioChampions c,
      Map<Long, AlunoResumo> nomes,
      Map<Fonte, Set<Long>> abertos) {
    Fonte fonte = p.fonte();
    boolean abre = fonte != null && abertos.get(fonte).contains(p.fonteId());
    return new Item(
        p.data(),
        t.id(),
        t.nome(),
        t.emoji(),
        p.criterioId(),
        c == null ? "" : c.nome(),
        c == null ? null : c.origem(),
        fonte == null ? A_MAO : fonte.name(),
        p.tema(),
        p.por(),
        abre ? fonte.rota(p.fonteId()) : null,
        p.alunoIds().stream()
            .map(id -> nomes.get(id).nome())
            .sorted(Pontuacao.alfabetica())
            .toList(),
        p.quantidade(),
        p.cada(),
        p.total());
  }
}
