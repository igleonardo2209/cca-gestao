package br.com.cca.gestao.catalogo.api;

import br.com.cca.gestao.catalogo.aplicacao.Livros;
import br.com.cca.gestao.catalogo.dominio.Avaliacao;
import br.com.cca.gestao.catalogo.dominio.Livro;
import br.com.cca.gestao.compartilhado.seguranca.Autenticado;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class LivrosController {
  private static final String VER = "materiais:ver";
  private static final String EDITAR = "materiais:editar";

  record Criterio(
      @NotBlank @Size(max = 60) String nome,
      BigDecimal pontos,
      BigDecimal minimo,
      Boolean livre,
      Boolean tarefas) {
    Avaliacao.Criterio valor() {
      return new Avaliacao.Criterio(
          nome, pontos, minimo, Boolean.TRUE.equals(livre), Boolean.TRUE.equals(tarefas));
    }
  }

  record Regras(
      Integer unidades,
      Integer unidadesPorProva,
      @NotNull BigDecimal mediaMinima,
      @NotNull @Size(max = 30) List<@NotNull @Valid Criterio> criterios,
      @Size(max = Avaliacao.MAX_UNIDADES)
          List<@NotNull @Size(max = 30) List<Avaliacao.@NotNull Valor>> porProva) {
    Avaliacao valor() {
      return new Avaliacao(
          unidades,
          unidadesPorProva,
          mediaMinima,
          criterios.stream().map(Criterio::valor).toList(),
          porProva);
    }
  }

  record Dados(
      @NotBlank @Size(max = 80) String nome,
      @NotBlank @Size(max = 80) String colecao,
      @NotNull String idioma,
      String nivel,
      @NotNull Livro.Publico publico,
      @NotNull @Size(max = 200) String editora,
      @NotNull @Size(max = 5000) String descricao,
      Integer paginas,
      Long proximoId,
      @NotNull Boolean disponivel,
      @NotNull @Valid Regras avaliacao,
      @NotNull Boolean ativar) {
    Livros.Enviado valor() {
      return new Livros.Enviado(
          nome,
          colecao,
          idioma,
          nivel,
          publico,
          editora,
          descricao,
          paginas,
          proximoId,
          disponivel,
          avaliacao.valor(),
          ativar);
    }
  }

  private final Livros livros;

  LivrosController(Livros livros) {
    this.livros = livros;
  }

  @Autenticado
  @GetMapping("/api/idiomas")
  List<Livros.IdiomaEnsino> idiomas() {
    return livros.idiomas();
  }

  @Exige(VER)
  @GetMapping("/api/livros")
  List<Livros.Completo> listar() {
    return livros.listar();
  }

  @Exige(VER)
  @GetMapping("/api/livros/{id}")
  Livros.Completo ver(@PathVariable long id) {
    return livros.ver(id);
  }

  @Exige(EDITAR)
  @PostMapping("/api/livros")
  Livros.Completo criar(@Valid @RequestBody Dados d) {
    return livros.criar(d.valor());
  }

  @Exige(EDITAR)
  @PutMapping("/api/livros/{id}")
  Livros.Completo alterar(@PathVariable long id, @Valid @RequestBody Dados d) {
    return livros.alterar(id, d.valor());
  }

  @Exige(EDITAR)
  @DeleteMapping("/api/livros/{id}/rascunho")
  Livros.Completo descartarRascunho(@PathVariable long id) {
    return livros.descartarRascunho(id);
  }
}
