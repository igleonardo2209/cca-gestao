package br.com.cca.gestao.busca;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.avaliacoes.ComNotas;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class BuscaTest extends ComNotas {
  private static String achar(Cliente quem, String termo) {
    var r = quem.pedir("POST", "/api/busca", Map.of("termo", termo));
    assertThat(r.status()).as(termo).isEqualTo(200);
    StringBuilder s = new StringBuilder();
    for (JsonNode g : r.corpo()) {
      s.append(g.path("id").asString()).append(':');
      g.path("itens").forEach(i -> s.append(' ').append(i.path("texto").asString()));
      s.append(';');
    }
    return s.toString();
  }

  private void comunicado(String titulo) {
    var dados =
        Map.of(
            "titulo",
            titulo,
            "conteudo",
            "x",
            "publicacao",
            HOJE.toString(),
            "prioridade",
            "NORMAL");
    assertThat(d.pedir("POST", "/api/comunicados", dados).status()).isLessThan(300);
  }

  @Test
  void nomesQueComecamComOQueFoiDigitado() {
    aluno("Clarice", turma);
    aluno("Cássio", turma);
    aluno("Caio", turma);
    aluno("Beto Carvalho", turma);
    turma("Canadá", outra, "00:00", "23:59");
    comunicado("Carnaval na escola");
    assertThat(achar(d, "ca"))
        .isEqualTo("alunos: Caio Cássio;turmas: Canadá;comunicados: Carnaval na escola;");
    assertThat(achar(d, " CÁS ")).isEqualTo("alunos: Cássio;");
    assertThat(achar(d, "beto  car")).isEqualTo("alunos: Beto Carvalho;");
    // Uma letra ainda não procura, e o meio do nome não vale.
    assertThat(achar(d, "c")).isEmpty();
    assertThat(achar(d, "arvalho")).isEmpty();
    assertThat(achar(d, "%")).isEmpty();
  }

  @Test
  void semNomeValemOsOutrosCampos() {
    comunicado("Festa de Natal");
    assertThat(achar(d, "a0")).startsWith("alunos: ");
    assertThat(achar(d, "interch")).isEqualTo("turmas: Um;");
    assertThat(achar(d, "natal")).isEqualTo("comunicados: Festa de Natal;");
    // Um nome em qualquer grupo dispensa os outros campos em todos.
    turma("Natália", outra, "00:00", "23:59");
    assertThat(achar(d, "natal")).isEqualTo("turmas: Natália;");
  }

  @Test
  void noMaximoCincoPorGrupoESoOQueAPessoaAlcanca() {
    long dois = turma("Dois", outra, "00:00", "23:59");
    for (int i = 0; i < 7; i++) aluno("Maria " + (7 - i), dois);
    assertThat(achar(d, "maria")).isEqualTo("alunos: Maria 1 Maria 2 Maria 3 Maria 4 Maria 5;");
    assertThat(achar(p, "maria")).isEmpty();
    assertThat(achar(p, "do")).isEmpty();
    assertThat(achar(p, "an")).isEqualTo("alunos: Ana;");
    JsonNode i =
        p.pedir("POST", "/api/busca", Map.of("termo", "ana")).corpo().get(0).path("itens").get(0);
    assertThat(i.propertyNames()).containsExactlyInAnyOrder("texto", "detalhe", "rota");
    assertThat(i.path("rota").toString()).isEqualTo("[\"/alunos\"," + ana + "]");
  }

  @Test
  void recusaTermoSemSentido() {
    assertThat(d.pedir("POST", "/api/busca", Map.of("termo", "a".repeat(101))).status())
        .isEqualTo(400);
    assertThat(d.pedir("POST", "/api/busca", Map.of()).status()).isEqualTo(400);
    // Pelo endereço não: o nome ficaria nos registros.
    assertThat(d.get("/api/busca?termo=ana").status()).isEqualTo(405);
  }
}
