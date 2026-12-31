package br.com.cca.gestao.matriculas.infra;

import br.com.cca.gestao.matriculas.aplicacao.ContratoResumo;
import br.com.cca.gestao.matriculas.aplicacao.PedidoDeContrato;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Os contratos emitidos. O banco só deixa mudar a situação, a assinatura e o motivo. */
@Repository
public class ContratosNoBanco {
  /** O contrato como saiu. */
  public record Escrito(
      long alunoId,
      Long responsavelId,
      PedidoDeContrato.Tipo tipo,
      int ano,
      String idioma,
      String livro,
      String campanha,
      LocalDate data,
      JsonNode empresa,
      JsonNode pessoa,
      String modelo,
      JsonNode condicoes,
      String quadro,
      String texto,
      String por) {
    /** Sem dado pessoal em registro que imprima o objeto. */
    @Override
    public String toString() {
      return "Escrito[…]";
    }
  }

  public record Emitido(
      long id,
      String numero,
      Escrito contrato,
      String situacao,
      LocalDate assinadoEm,
      String motivo,
      long emitidoPor) {
    public boolean cancelado() {
      return situacao.equals("CANCELADO");
    }
  }

  public record Valido(String numero, JsonNode pessoa) {}

  private static final String NUMERO = "lpad(c.ordem::text, 4, '0') || '/' || c.ano_emissao";
  private static final String RESUMO =
      "SELECT c.id, "
          + NUMERO
          + """
           AS numero, c.aluno_id, c.pessoa->>'nome' AS aluno, c.pessoa->>'codigo' AS codigo,
            c.tipo, c.ano, c.idioma, c.livro, c.data, c.situacao, c.assinado_em,
            EXISTS (SELECT 1 FROM arquivo a
              WHERE a.dono_tipo = 'contrato' AND a.dono_id = c.id) AS com_copia
          FROM contrato c
          """;

  private final JdbcClient banco;
  private final JsonMapper json;

  ContratosNoBanco(JdbcClient banco, JsonMapper json) {
    this.banco = banco;
    this.json = json;
  }

  /** Todos, do mais novo para o mais antigo: a busca da tela alcança os anos anteriores (D125). */
  public List<ContratoResumo> todos() {
    return banco.sql(RESUMO + "ORDER BY c.id DESC").query(ContratoResumo.class).list();
  }

  public List<ContratoResumo> doAluno(long alunoId) {
    return banco
        .sql(RESUMO + "WHERE c.aluno_id = ? ORDER BY c.id DESC")
        .param(alunoId)
        .query(ContratoResumo.class)
        .list();
  }

  public Optional<Valido> valido(long alunoId, String idioma, int ano) {
    return validos("AND c.idioma = ? AND c.ano = ?", alunoId, idioma, ano);
  }

  public Optional<Valido> ultimo(long alunoId) {
    return validos("ORDER BY c.id DESC LIMIT 1", alunoId);
  }

  /** O contrato feito para o livro; se não houver, o do ano em que ele terminou. */
  public Optional<Integer> horas(long alunoId, String idioma, String livro, int ano) {
    return banco
        .sql(
            """
            SELECT (condicoes->>'cargaHoraria')::int FROM contrato
            WHERE aluno_id = ? AND idioma = ? AND situacao <> 'CANCELADO'
              AND (livro = ? OR ano = ?)
            ORDER BY livro = ? DESC, id DESC LIMIT 1
            """)
        .params(alunoId, idioma, livro, ano, livro)
        .query(Integer.class)
        .optional();
  }

  public Optional<String> colecao(String idioma, String livro) {
    return banco
        .sql(
            """
            SELECT l.colecao FROM livro l JOIN idioma i ON i.id = l.idioma_id
            WHERE i.nome = ? AND l.nome = ?
            """)
        .params(idioma, livro)
        .query(String.class)
        .optional();
  }

  private Optional<Valido> validos(String resto, Object... valores) {
    return banco
        .sql(
            "SELECT "
                + NUMERO
                + ", c.pessoa::text FROM contrato c"
                + " WHERE c.aluno_id = ? AND c.situacao <> 'CANCELADO' "
                + resto)
        .params(valores)
        .query((r, n) -> new Valido(r.getString(1), json.readTree(r.getString(2))))
        .optional();
  }

  /** Quem chama já está na fila: o número seguinte é de uma pessoa só. */
  public long gravar(Escrito c, long emitidoPor) {
    int ano = c.data.getYear();
    return banco
        .sql(
            """
            INSERT INTO contrato (ano_emissao, ordem, data, aluno_id, responsavel_id, tipo, ano,
              idioma, livro, campanha, modelo, empresa, pessoa, condicoes, quadro, texto,
              emitido_por, por)
            VALUES (?, (SELECT coalesce(max(ordem), 0) + 1 FROM contrato WHERE ano_emissao = ?), ?,
              ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?::jsonb, ?::jsonb, ?, ?, ?, ?) RETURNING id
            """)
        .params(
            ano,
            ano,
            c.data,
            c.alunoId,
            c.responsavelId,
            c.tipo.name(),
            c.ano,
            c.idioma,
            c.livro,
            c.campanha,
            c.modelo,
            c.empresa.toString(),
            c.pessoa.toString(),
            c.condicoes.toString(),
            c.quadro,
            c.texto,
            emitidoPor,
            c.por)
        .query(Long.class)
        .single();
  }

  public Optional<Emitido> achar(long id) {
    return ler(id, "");
  }

  /** Assinar e cancelar ao mesmo tempo: um espera o outro. */
  public Optional<Emitido> travar(long id) {
    return ler(id, " FOR UPDATE");
  }

  private Optional<Emitido> ler(long id, String fim) {
    return banco
        .sql("SELECT c.*, " + NUMERO + " AS numero FROM contrato c WHERE c.id = ?" + fim)
        .param(id)
        .query((r, n) ->
            new Emitido(
                r.getLong("id"),
                r.getString("numero"),
                new Escrito(
                    r.getLong("aluno_id"),
                    r.getObject("responsavel_id", Long.class),
                    PedidoDeContrato.Tipo.valueOf(r.getString("tipo")),
                    r.getInt("ano"),
                    r.getString("idioma"),
                    r.getString("livro"),
                    r.getString("campanha"),
                    r.getObject("data", LocalDate.class),
                    json.readTree(r.getString("empresa")),
                    json.readTree(r.getString("pessoa")),
                    r.getString("modelo"),
                    json.readTree(r.getString("condicoes")),
                    r.getString("quadro"),
                    r.getString("texto"),
                    r.getString("por")),
                r.getString("situacao"),
                r.getObject("assinado_em", LocalDate.class),
                r.getString("motivo"),
                r.getLong("emitido_por")))
        .optional();
  }

  public void assinar(long id, LocalDate data) {
    banco
        .sql("UPDATE contrato SET situacao = 'ASSINADO', assinado_em = ? WHERE id = ?")
        .params(data, id)
        .update();
  }

  public void cancelar(long id, String motivo) {
    banco
        .sql("UPDATE contrato SET situacao = 'CANCELADO', motivo = ? WHERE id = ?")
        .params(motivo, id)
        .update();
  }
}
