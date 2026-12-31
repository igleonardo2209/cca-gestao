package br.com.cca.gestao.busca.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.AlunosVisiveis;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Texto;
import br.com.cca.gestao.comunicados.aplicacao.Comunicados;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas;
import com.fasterxml.jackson.annotation.JsonIgnore;
import java.text.Collator;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.function.Predicate;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * A busca do topo. Aparecem os nomes que começam com o que foi digitado (D86). Só quando nenhum
 * começa assim, em grupo nenhum, valem os outros campos, também pelo começo.
 */
@Service
@Transactional(readOnly = true)
public class Busca {
  private static final int POR_GRUPO = 5;
  private static final int MINIMO = 2;

  /**
   * @param rota partes do endereço da tela
   * @param outros o que também vale na busca
   */
  public record Achado(
      String texto, String detalhe, List<Object> rota, @JsonIgnore List<String> outros) {}

  /**
   * @param id alunos, turmas ou comunicados
   */
  public record Grupo(String id, List<Achado> itens) {}

  private final AlunosVisiveis alunos;
  private final LeituraDeTurmas turmas;
  private final Comunicados comunicados;

  Busca(AlunosVisiveis alunos, LeituraDeTurmas turmas, Comunicados comunicados) {
    this.alunos = alunos;
    this.turmas = turmas;
    this.comunicados = comunicados;
  }

  public List<Grupo> procurar(String digitado, UsuarioAtual quem) {
    String termo = Texto.semAcento(digitado);
    if (termo.length() < MINIMO) return List.of();
    List<Grupo> tudo = tudo(quem);
    List<Grupo> porNome = filtrar(tudo, a -> comeca(a.texto, termo));
    if (porNome.isEmpty())
      return limitar(filtrar(tudo, a -> a.outros.stream().anyMatch(v -> comeca(v, termo))));
    Comparator<Achado> alfabetica =
        Comparator.comparing(Achado::texto, Collator.getInstance(Locale.of("pt", "BR")));
    return limitar(
        porNome.stream()
            .map(g -> new Grupo(g.id, g.itens.stream().sorted(alfabetica).toList()))
            .toList());
  }

  /** Só o que a pessoa já pode ver nas telas. */
  private List<Grupo> tudo(UsuarioAtual quem) {
    List<Grupo> l = new ArrayList<>();
    l.add(
        new Grupo(
            "alunos",
            alunos.listar(quem).stream()
                .map(a -> achado(a.nome(), a.codigo(), "/alunos", a.id(), List.of()))
                .toList()));
    if (quem.pode("turmas:ver"))
      l.add(
          new Grupo(
              "turmas",
              turmas.listar(quem).stream()
                  .map(t -> achado(t.nome(), t.livro(), "/turmas", t.id(), List.of()))
                  .toList()));
    if (quem.pode("comunicados:ver"))
      l.add(
          new Grupo(
              "comunicados",
              comunicados.listar(quem).stream()
                  .map(Comunicados.Resumo::basico)
                  .map(c ->
                      achado(c.titulo(), c.por(), "/comunicados", c.id(), palavras(c.titulo())))
                  .toList()));
    return l;
  }

  private static Achado achado(
      String texto, String detalhe, String tela, long id, List<String> palavras) {
    return new Achado(
        texto,
        detalhe,
        List.of(tela, id),
        Stream.concat(Stream.of(detalhe), palavras.stream()).toList());
  }

  private static List<String> palavras(String titulo) {
    return Stream.of(titulo.split("[^\\p{L}\\p{N}]+")).filter(p -> !p.isEmpty()).toList();
  }

  private static boolean comeca(String texto, String termo) {
    return Texto.semAcento(texto).startsWith(termo);
  }

  private static List<Grupo> filtrar(List<Grupo> l, Predicate<Achado> vale) {
    return l.stream()
        .map(g -> new Grupo(g.id, g.itens.stream().filter(vale).toList()))
        .filter(g -> !g.itens.isEmpty())
        .toList();
  }

  private static List<Grupo> limitar(List<Grupo> l) {
    return l.stream()
        .map(g -> new Grupo(g.id, g.itens.stream().limit(POR_GRUPO).toList()))
        .toList();
  }
}
