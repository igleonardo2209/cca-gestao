package br.com.cca.gestao.champions.aplicacao;

import br.com.cca.gestao.champions.aplicacao.ValoresDosPontos.Origem;
import br.com.cca.gestao.champions.dominio.CriterioChampions;
import br.com.cca.gestao.champions.infra.CriterioChampionsRepository;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class FormasDePontuar {
  private static final int MAX_NOME = 60;
  private static final int MAX_PONTOS = 1000;

  /**
   * @param origem de onde os pontos vêm sozinhos; {@code null} nas lançadas à mão
   */
  public record Forma(long id, String nome, int pontos, String origem) {}

  private final CriterioChampionsRepository criterios;
  private final Fila fila;

  FormasDePontuar(CriterioChampionsRepository criterios, Fila fila) {
    this.criterios = criterios;
    this.fila = fila;
  }

  @Transactional(readOnly = true)
  public List<Forma> listar() {
    return criterios.findByRemovidoFalseOrderById().stream()
        .map(c -> new Forma(c.id(), c.nome(), c.pontos(), c.origem()))
        .toList();
  }

  public void criar(String nome, int pontos) {
    fila.entrar();
    criterios.saveAndFlush(new CriterioChampions(conferir(nome, pontos), pontos));
  }

  public void alterar(long id, String nome, int pontos) {
    fila.entrar();
    CriterioChampions c = achar(id);
    c.mudar(conferir(nome, pontos), pontos);
    criterios.flush();
  }

  public void remover(long id) {
    fila.entrar();
    CriterioChampions c = achar(id);
    if (c.origem() != null) throw vemSozinho(c.origem());
    c.remover();
    criterios.flush();
  }

  static Falha vemSozinho(String origem) {
    return new Falha(
        409, origem.equals(Origem.THEMATIC.name()) ? "pontos_da_thematic" : "pontos_do_clube");
  }

  private CriterioChampions achar(long id) {
    return criterios.findByIdAndRemovidoFalse(id).orElseThrow(Falha::naoEncontrado);
  }

  private static String conferir(String nome, int pontos) {
    String limpo = nome.strip();
    Falha.exigir(!limpo.isEmpty() && limpo.length() <= MAX_NOME);
    Falha.exigir(pontos >= 1 && pontos <= MAX_PONTOS);
    return limpo;
  }
}
