package br.com.cca.gestao.documentos.infra;

import br.com.cca.gestao.documentos.aplicacao.DocumentoResumo;
import br.com.cca.gestao.documentos.aplicacao.Pedido;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/** Os documentos emitidos. Só se inclui: o que saiu no papel não muda nem se apaga. */
@Repository
public class Emitidos {
  /**
   * @param turmaId resultado que o certificado atesta, com {@code ciclo} e {@code livro}; {@code
   *     null} nos outros tipos
   */
  public record Novo(
      Pedido.Tipo tipo,
      LocalDate data,
      long alunoId,
      Long turmaId,
      Integer ciclo,
      String livro,
      Object papel,
      Object aluno,
      Object conteudo,
      long emitidoPor,
      String por) {}

  public record Emitido(
      long id,
      String numero,
      LocalDate data,
      long alunoId,
      ObjectNode papel,
      JsonNode aluno,
      ObjectNode conteudo,
      long emitidoPor,
      String por,
      boolean valido) {}

  // O certificado vale enquanto o aluno continuar aprovado naquele livro.
  private static final String LEITURA =
      """
      SELECT d.*, d.turma_id IS NULL OR EXISTS (
        SELECT 1 FROM resultado r WHERE r.turma_id = d.turma_id AND r.ciclo = d.ciclo
          AND r.aluno_id = d.aluno_id AND r.livro = d.livro AND r.resultado = 'APROVADO') AS valido
      FROM documento d
      """;

  private final JdbcClient banco;
  private final JsonMapper json;

  Emitidos(JdbcClient banco, JsonMapper json) {
    this.banco = banco;
    this.json = json;
  }

  /** Quem chama já está na fila: o número seguinte é de uma pessoa só. */
  public long gravar(Novo d) {
    int ano = d.data.getYear();
    return banco
        .sql(
            """
            INSERT INTO documento (ano, ordem, tipo, data, aluno_id, turma_id, ciclo, livro,
              papel, aluno, conteudo, emitido_por, por)
            VALUES (?, (SELECT coalesce(max(ordem), 0) + 1 FROM documento WHERE ano = ?), ?, ?, ?,
              ?, ?, ?, ?::jsonb, ?::jsonb, ?::jsonb, ?, ?) RETURNING id
            """)
        .params(
            ano,
            ano,
            d.tipo.name(),
            d.data,
            d.alunoId,
            d.turmaId,
            d.ciclo,
            d.livro,
            json.writeValueAsString(d.papel),
            json.writeValueAsString(d.aluno),
            json.writeValueAsString(d.conteudo),
            d.emitidoPor,
            d.por)
        .query(Long.class)
        .single();
  }

  public Optional<Emitido> achar(long id) {
    return banco
        .sql(LEITURA + "WHERE d.id = ?")
        .param(id)
        .query((r, n) ->
            new Emitido(
                r.getLong("id"),
                numero(r.getInt("ordem"), r.getInt("ano")),
                r.getObject("data", LocalDate.class),
                r.getLong("aluno_id"),
                (ObjectNode) json.readTree(r.getString("papel")),
                json.readTree(r.getString("aluno")),
                (ObjectNode) json.readTree(r.getString("conteudo")),
                r.getLong("emitido_por"),
                r.getString("por"),
                r.getBoolean("valido")))
        .optional();
  }

  /** Todos, do mais novo para o mais antigo: a busca da tela alcança os anos anteriores (D125). */
  public List<DocumentoResumo> listar() {
    return banco
        .sql(LEITURA + "ORDER BY d.id DESC")
        .query((r, n) -> {
          JsonNode aluno = json.readTree(r.getString("aluno"));
          return new DocumentoResumo(
              r.getLong("id"),
              numero(r.getInt("ordem"), r.getInt("ano")),
              Pedido.Tipo.valueOf(r.getString("tipo")),
              aluno.path("nome").asString(),
              aluno.path("codigo").asString(),
              r.getString("livro"),
              r.getObject("data", LocalDate.class),
              r.getString("por"),
              r.getBoolean("valido"));
        })
        .list();
  }

  private static String numero(int ordem, int ano) {
    return "%04d/%d".formatted(ordem, ano);
  }
}
