package br.com.cca.gestao.catalogo.aplicacao;

import br.com.cca.gestao.catalogo.dominio.Livro;
import br.com.cca.gestao.catalogo.infra.IdiomaRepository;
import br.com.cca.gestao.catalogo.infra.LivroRepository;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Porta do catálogo para os demais módulos. */
@Service
@Transactional(readOnly = true)
public class Catalogo {
  public record LivroResumo(
      long id, String nome, long idiomaId, String idioma, boolean disponivel) {}

  public record IdiomaResumo(long id, String nome, List<String> niveis) {}

  private final IdiomaRepository idiomas;
  private final LivroRepository livros;

  Catalogo(IdiomaRepository idiomas, LivroRepository livros) {
    this.idiomas = idiomas;
    this.livros = livros;
  }

  public Map<Long, LivroResumo> livros() {
    return livros.findAllByOrderById().stream()
        .map(Catalogo::resumo)
        .collect(Collectors.toMap(LivroResumo::id, Function.identity()));
  }

  /** Inclui os que a escola deixou de ensinar: há quem já os estude. */
  public List<IdiomaResumo> idiomas() {
    return idiomas.findAll().stream()
        .map(i -> new IdiomaResumo(i.id(), i.nome(), i.niveis()))
        .toList();
  }

  private static LivroResumo resumo(Livro l) {
    Livro.Dados d = l.dados();
    return new LivroResumo(l.id(), d.nome(), d.idioma().id(), d.idioma().nome(), d.disponivel());
  }
}
