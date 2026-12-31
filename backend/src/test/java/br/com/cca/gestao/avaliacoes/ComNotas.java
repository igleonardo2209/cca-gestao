package br.com.cca.gestao.avaliacoes;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import tools.jackson.databind.JsonNode;

/** Uma turma com Ana e Beto, e o que os testes de notas repetem. */
public abstract class ComNotas extends ComTurma {
  protected long daniel;
  protected long outra;
  protected long turma;
  protected long ana;
  protected long beto;
  protected Cliente p;
  protected Cliente c;
  protected Cliente d;

  @BeforeEach
  void preparar() {
    daniel = ids.get(Cargo.PROFESSOR);
    outra = pessoa(Cargo.PROFESSOR, "outra");
    turma = turma("Um", daniel, "00:00", "23:59");
    ana = noLivro("Ana");
    beto = noLivro("Beto");
    p = como(Cargo.PROFESSOR);
    c = como(Cargo.COORDENACAO);
    d = como(Cargo.DIRECAO);
  }

  protected long noLivro(String nome) {
    long id = aluno(nome, turma);
    dono.sql("INSERT INTO percurso VALUES (?, 0, 1, 4, 'EM_CURSO')").param(id).update();
    return id;
  }

  /** Passa a turma para outro livro, como se tivesse começado nele. */
  protected void livro(long livro, long idioma) {
    // Idioma e livro mudam em quatro tabelas que se conferem.
    dono.sql(
            """
            SET session_replication_role = replica;
            UPDATE turma SET idioma_id = %1$d;
            UPDATE vinculo SET idioma_id = %1$d;
            UPDATE percurso SET idioma_id = %1$d, livro_id = %2$d;
            UPDATE turma_ciclo SET livro_id = %2$d, esquema_id =
              (SELECT id FROM esquema_avaliacao WHERE livro_id = %2$d AND situacao = 'ATIVO');
            RESET session_replication_role
            """
                .formatted(idioma, livro))
        .update();
  }

  protected static String prova(Object chave, int n) {
    return "/api/turmas/" + chave + "/notas/" + n;
  }

  protected static String codigo(Resposta r) {
    return r.status() == 200 ? "aceitou" : r.codigo();
  }

  protected static JsonNode linha(JsonNode lancamento, long aluno) {
    for (JsonNode a : lancamento.path("alunos")) if (a.path("id").asLong() == aluno) return a;
    throw new AssertionError("sem o aluno " + aluno);
  }

  protected static Map<String, Object> nota(
      Long avaliacao, String criterio, long aluno, String anterior, String valor) {
    Map<String, Object> n = new HashMap<>();
    n.put("avaliacaoId", avaliacao);
    n.put("criterio", criterio);
    n.put("alunoId", aluno);
    n.put("anterior", anterior == null ? null : new BigDecimal(anterior));
    n.put("valor", valor == null ? null : new BigDecimal(valor));
    return n;
  }

  /** Na ordem das avaliações da tela; {@code null} deixa como está. */
  protected Resposta lancar(Cliente quem, Object chave, int n, long aluno, String... valores) {
    JsonNode tela = quem.get(prova(chave, n)).corpo();
    List<Object> l = new ArrayList<>();
    for (int i = 0; i < valores.length; i++) {
      if (valores[i] == null) continue;
      JsonNode a = tela.path("avaliacoes").get(i);
      JsonNode antes = linha(tela, aluno).path("celulas").get(i).path("valor");
      l.add(
          nota(
              a.path("id").isNull() ? null : a.path("id").asLong(),
              a.path("criterio").asString(),
              aluno,
              antes.isNull() ? null : antes.asString(),
              valores[i]));
    }
    return quem.pedir("PUT", prova(chave, n), l);
  }

  /** As mesmas notas nas provas todas do livro. */
  protected void completar(Cliente quem, Object chave, long aluno, String... valores) {
    int provas = quem.get("/api/turmas/" + chave + "/notas").corpo().path("provas").size();
    for (int n = 1; n <= provas; n++) {
      Resposta r = lancar(quem, chave, n, aluno, valores);
      if (r.status() != 200) throw new AssertionError(r.corpo());
    }
  }
}
