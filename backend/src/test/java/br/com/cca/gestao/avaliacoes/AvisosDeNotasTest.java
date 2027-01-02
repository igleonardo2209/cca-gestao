package br.com.cca.gestao.avaliacoes;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class AvisosDeNotasTest extends ComNotas {
  private static final String[] BOAS = {"20", "20", "20", "10", "10"};

  private static List<JsonNode> itens(Cliente x, String texto) {
    return x.get("/api/notificacoes")
        .corpo()
        .path("itens")
        .valueStream()
        .filter(n -> n.path("texto").asString().equals(texto))
        .toList();
  }

  private static JsonNode unico(Cliente x, String texto) {
    List<JsonNode> l = itens(x, texto);
    assertThat(l).as(texto).hasSize(1);
    return l.getFirst();
  }

  private void avancar(Cliente quem, Object chave, String acao) {
    var r = quem.pedir("POST", "/api/turmas/" + chave + "/fechamento", Map.of("acao", acao));
    assertThat(codigo(r)).isEqualTo("aceitou");
  }

  private void passarOTempo() {
    dono.sql("UPDATE central_avisos SET conferida_em = NULL").update();
  }

  private static String motivos(JsonNode n) {
    return n.path("dados").path("motivos").asString();
  }

  @Test
  void cadaEtapaAvisaQuemFazAProximaEOFimAvisaOProfessor() {
    completar(p, turma, ana, BOAS);
    completar(p, turma, beto, BOAS);
    avancar(p, turma, "FINALIZAR");
    assertThat(unico(c, "NOTAS_REVISAR").path("rota").asString()).isEqualTo("/avaliacoes/" + turma);
    assertThat(itens(p, "NOTAS_REVISAR")).isEmpty();
    avancar(c, turma, "REVISAR");
    assertThat(unico(c, "NOTAS_REVISAR").path("lida").asBoolean()).isTrue();
    assertThat(unico(d, "NOTAS_CONFIRMAR").path("lida").asBoolean()).isFalse();
    avancar(d, turma, "CONFIRMAR");
    assertThat(unico(d, "NOTAS_CONFIRMAR").path("lida").asBoolean()).isTrue();
    // A turma já está no livro seguinte: o aviso abre o que terminou.
    var fim = unico(p, "RESULTADO");
    assertThat(fim.path("rota").asString()).isEqualTo("/avaliacoes/" + turma + "-1");
    assertThat(fim.path("dados").path("livro").asString()).isEqualTo("Interchange 3");
    var r =
        c.pedir(
            "POST",
            "/api/turmas/" + turma + "-1/fechamento/reabrir",
            Map.of("motivo", "Nota errada"));
    assertThat(codigo(r)).isEqualTo("aceitou");
    assertThat(unico(p, "NOTAS_REABERTAS").path("rota").asString())
        .isEqualTo("/avaliacoes/" + turma + "-1");
  }

  @Test
  void quandoATurmaEncerraOAvisoAbreElaMesma() {
    livro(6, 1); // Passages 2, o último de inglês para adultos
    String[] notas = {"40", "20", "8", "8", "4"};
    completar(p, turma, ana, notas);
    completar(p, turma, beto, notas);
    avancar(p, turma, "FINALIZAR");
    avancar(c, turma, "REVISAR");
    avancar(d, turma, "CONFIRMAR");
    assertThat(unico(p, "RESULTADO").path("rota").asString()).isEqualTo("/avaliacoes/" + turma);
  }

  @Test
  void alunoEmRiscoAvisaQuemLancaNotasUmaVezPorMotivo() {
    p.get("/api/notificacoes");
    // Escrita abaixo do mínimo: recuperação, mesmo com o total acima da média.
    lancar(p, turma, 1, ana, "10", "25", "20", "15", "15");
    assertThat(itens(p, "RISCO")).as("só de dez em dez minutos").isEmpty();
    passarOTempo();
    assertThat(motivos(unico(p, "RISCO"))).isEqualTo("REPROVACAO");
    assertThat(motivos(unico(d, "RISCO"))).isEqualTo("REPROVACAO");
    // De outra turma, ou de quem não lança notas, não.
    assertThat(itens(como("outra"), "RISCO")).isEmpty();
    assertThat(itens(como(Cargo.SECRETARIA), "RISCO")).isEmpty();
    // Mais duas notas baixas e a média cai: avisa só do que é novo.
    lancar(p, turma, 1, ana, null, "5", "5", null, null);
    passarOTempo();
    var l = itens(p, "RISCO");
    assertThat(l).hasSize(2);
    assertThat(motivos(l.getFirst())).isEqualTo("MEDIA,BAIXO");
    assertThat(l.getFirst().path("dados").path("aluno").asString()).isEqualTo("Ana");
    assertThat(l.getFirst().path("rota").asString()).isEqualTo("/alunos/" + ana);
    passarOTempo();
    assertThat(itens(p, "RISCO")).hasSize(2);
  }

  @Test
  void faltaDemaisTambemERisco() {
    dono.sql(
            """
            WITH a AS (INSERT INTO aula (turma_id, ciclo, data, conteudo, atividades, observacao,
              tarefa, por, em) SELECT ?, 1, ?, '', '', '', '', 'x', now() RETURNING id)
            INSERT INTO presenca (aula_id, aluno_id, situacao, justificativa)
            SELECT id, ?, 'AUSENTE', '' FROM a
            """)
        .params(turma, HOJE, beto)
        .update();
    var n = unico(p, "RISCO");
    assertThat(motivos(n)).isEqualTo("FREQUENCIA");
    assertThat(n.path("dados").path("aluno").asString()).isEqualTo("Beto");
  }
}
