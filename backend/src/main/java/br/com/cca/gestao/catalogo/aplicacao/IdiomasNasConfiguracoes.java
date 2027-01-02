package br.com.cca.gestao.catalogo.aplicacao;

import br.com.cca.gestao.catalogo.dominio.Idioma;
import br.com.cca.gestao.catalogo.dominio.Livro;
import br.com.cca.gestao.catalogo.infra.IdiomaRepository;
import br.com.cca.gestao.catalogo.infra.LivroRepository;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.valor.Texto;
import br.com.cca.gestao.configuracao.aplicacao.IdiomasDaEscola;
import br.com.cca.gestao.configuracao.aplicacao.Mudanca;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Idiomas e níveis que a escola ensina. O que já está em uso não sai. */
@Component
@Transactional
class IdiomasNasConfiguracoes implements IdiomasDaEscola {
  private final IdiomaRepository idiomas;
  private final LivroRepository livros;
  private final List<UsoDosIdiomas> usos;

  IdiomasNasConfiguracoes(
      IdiomaRepository idiomas, LivroRepository livros, List<UsoDosIdiomas> usos) {
    this.idiomas = idiomas;
    this.livros = livros;
    this.usos = usos;
  }

  @Override
  @Transactional(readOnly = true)
  public List<IdiomasDaEscola.Ensinado> todos() {
    return idiomas.findAllByOrderByOrdem().stream()
        .map(i -> new IdiomasDaEscola.Ensinado(i.nome(), i.niveis(), i.ativo()))
        .toList();
  }

  @Override
  public List<Mudanca> gravar(List<IdiomasDaEscola.Ensinado> enviados) {
    List<IdiomasDaEscola.Ensinado> novos =
        enviados.stream()
            .map(i ->
                new IdiomasDaEscola.Ensinado(
                    i.nome().strip(), i.niveis().stream().map(String::strip).toList(), i.ativo()))
            .toList();
    Falha.exigir(!novos.isEmpty() && semRepetir(novos.stream().map(i -> i.nome()).toList()));
    Falha.exigir(novos.stream().allMatch(IdiomasNasConfiguracoes::valido));
    Map<String, IdiomasDaEscola.Ensinado> porNome =
        novos.stream()
            .collect(Collectors.toMap(IdiomasDaEscola.Ensinado::nome, Function.identity()));
    List<Idioma> antes = idiomas.findAllByOrderByOrdem();
    List<Livro> doCatalogo = livros.findAllByOrderById();
    List<Mudanca> l = new ArrayList<>();
    for (Idioma a : antes) {
      List<Livro> dele =
          doCatalogo.stream().filter(x -> x.dados().idioma().id().equals(a.id())).toList();
      IdiomasDaEscola.Ensinado n = porNome.get(a.nome());
      if (n == null) {
        if (!dele.isEmpty() || usos.stream().anyMatch(u -> u.idiomaCitado(a.nome())))
          throw emUso(a);
        l.add(Mudanca.chamada("idioma", a.nome(), true, false));
        idiomas.delete(a);
        continue;
      }
      if (a.ativo()
          && !n.ativo()
          && (dele.stream().anyMatch(x -> x.dados().disponivel())
              || usos.stream().anyMatch(u -> u.idiomaAtivo(a.id())))) throw emUso(a);
      for (String nivel : a.niveis())
        if (!n.niveis().contains(nivel)
            && (dele.stream().anyMatch(x -> nivel.equals(x.dados().nivel()))
                || usos.stream().anyMatch(u -> u.nivelCitado(a.id(), nivel))))
          throw new Falha(409, "nivel_em_uso", Map.of("nome", a.nome(), "nivel", nivel));
      l.add(Mudanca.chamada("idioma_ativo", a.nome(), a.ativo(), n.ativo()));
      l.add(Mudanca.chamada("niveis", a.nome(), junto(a.niveis()), junto(n.niveis())));
    }
    Map<String, Idioma> atuais =
        antes.stream().collect(Collectors.toMap(Idioma::nome, Function.identity()));
    for (int i = 0; i < novos.size(); i++) {
      IdiomasDaEscola.Ensinado n = novos.get(i);
      Idioma x = atuais.get(n.nome());
      if (x == null) {
        x = new Idioma(n.nome());
        l.add(Mudanca.chamada("niveis", n.nome(), "", junto(n.niveis())));
      }
      x.mudar(n.niveis(), n.ativo(), i);
      idiomas.save(x);
    }
    idiomas.flush();
    return l;
  }

  private static boolean valido(IdiomasDaEscola.Ensinado i) {
    return !i.nome().isEmpty()
        && !i.niveis().isEmpty()
        && i.niveis().stream().allMatch(n -> !n.isEmpty() && n.length() <= 20)
        && semRepetir(i.niveis());
  }

  private static boolean semRepetir(List<String> l) {
    return l.stream().map(Texto::semAcento).distinct().count() == l.size();
  }

  private static String junto(List<String> niveis) {
    return String.join(", ", niveis);
  }

  private static Falha emUso(Idioma i) {
    return new Falha(409, "idioma_em_uso", Map.of("nome", i.nome()));
  }
}
