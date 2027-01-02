package br.com.cca.gestao.gerador;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** Os mesmos casos de gerador.spec.ts, da simulação que as telas usam. */
class GeradorTest extends ComTurma {
  private static final String ROTA = "/api/gerador";
  private static final Map<String, Object> COLA =
      Map.of("nome", " Cola ", "quantidade", "3", "professor", "Bia");

  private long rui;
  private long canada;
  private long noruega;
  private long ana;
  private long beto;

  @BeforeEach
  void preparar() {
    rui = pessoa(Cargo.PROFESSOR, "rui");
    long bia = pessoa(Cargo.PROFESSOR, "bia");
    noruega = turma("Noruega", bia, "10:00", "11:00");
    canada = turma("Canadá", rui, "08:00", "09:00");
    ana = aluno("Ana Fictícia", canada);
    beto = aluno("Beto Fictício", noruega);
  }

  private static List<String> nomes(JsonNode l) {
    return l.valueStream().map(x -> x.path("nome").asString()).toList();
  }

  private static JsonNode ver(Cliente c) {
    Resposta r = c.get(ROTA);
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    return r.corpo();
  }

  private static Map<String, Object> pedido(long aluno, long livro, String chegada, String fim) {
    return Map.of("alunoId", aluno, "livroId", livro, "chegada", chegada, "entrega", fim);
  }

  @Test
  void professorAlcancaSoAsPropriasTurmasEAlunos() {
    for (Cargo c : List.of(Cargo.DIRECAO, Cargo.COORDENACAO, Cargo.SECRETARIA))
      assertThat(nomes(ver(como(c)).path("turmas"))).containsExactly("Canadá", "Noruega");
    JsonNode p = ver(como("rui"));
    assertThat(nomes(p.path("turmas"))).containsExactly("Canadá");
    assertThat(p.path("turmas").path(0).path("alunos").path(0).asString())
        .isEqualTo("Ana Fictícia");
    assertThat(p.path("turmas").path(0).path("professor").asString()).isNotEmpty();
    assertThat(nomes(p.path("alunos"))).containsExactly("Ana Fictícia");
    assertThat(p.path("professores").toString())
        .contains("bia", "rui")
        .doesNotContain("secretaria");
    assertThat(nomes(p.path("livros"))).contains("Interchange 1").doesNotContain("Livro a definir");
    assertThat(p.path("livros").path(0).path("provas").isObject()).isTrue();
    assertThat(p.path("livros").path(0).path("pdf").isNull()).isTrue();
  }

  @Test
  void aTurmaLevaAPontuacaoComQueComecouOLivro() {
    JsonNode antes = turma(ver(como(Cargo.DIRECAO)), "Canadá");
    long livro = antes.path("livroId").asLong();
    int versao = antes.path("avaliacao").path("versao").asInt();
    assertThat(versao).isPositive();
    dono.sql("UPDATE turma_ciclo SET esquema_id = NULL WHERE turma_id = " + noruega).update();
    // Outra versão entra em uso no livro: a turma que já começou fica com a dela.
    try {
      dono.sql(
              "UPDATE esquema_avaliacao SET situacao = 'SUBSTITUIDO' WHERE situacao = 'ATIVO'"
                  + " AND livro_id = "
                  + livro)
          .update();
      JsonNode p = ver(como(Cargo.DIRECAO));
      assertThat(turma(p, "Canadá").path("avaliacao")).isEqualTo(antes.path("avaliacao"));
      assertThat(turma(p, "Noruega").path("avaliacao").isNull()).isTrue();
    } finally {
      dono.sql(
              "UPDATE esquema_avaliacao SET situacao = 'ATIVO' WHERE versao = "
                  + versao
                  + " AND livro_id = "
                  + livro)
          .update();
    }
  }

  private static JsonNode turma(JsonNode painel, String nome) {
    return painel
        .path("turmas")
        .valueStream()
        .filter(t -> t.path("nome").asString().equals(nome))
        .findFirst()
        .orElseThrow();
  }

  @Test
  void calendarioImpressoNaoLevaAssuntoInternoNemDeUmaTurma() {
    Cliente d = como(Cargo.DIRECAO);
    evento(d, "FERIADO", "Feriado de teste", List.of());
    evento(d, "REUNIAO_PAIS", "Reunião de pais", List.of());
    evento(d, "REUNIAO_PEDAGOGICA", "Reunião pedagógica", List.of());
    evento(d, "PRAZO", "Entrega de notas", List.of());
    evento(d, "THEMATIC", "Só do Canadá", List.of(canada));
    JsonNode l = ver(d).path("eventos");
    assertThat(nomes(l)).containsExactly("Feriado de teste", "Reunião de pais");
    assertThat(l.path(0).path("tipo").asString()).isEqualTo("fe");
    assertThat(l.path(1).path("tipo").asString()).isEqualTo("ev");
    assertThat(l.path(0).path("inicio").asString()).isEqualTo(HOJE.toString());
  }

  private static void evento(Cliente c, String tipo, String titulo, List<Long> turmas) {
    Map<String, Object> e = new HashMap<>();
    e.put("tipo", tipo);
    e.put("titulo", titulo);
    e.put("descricao", "");
    e.put("inicio", HOJE.toString());
    e.put("fim", HOJE.toString());
    e.put("horaInicio", "");
    e.put("horaFim", "");
    e.put("turmaIds", turmas);
    Resposta r = c.pedir("POST", "/api/eventos", e);
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
  }

  @Test
  void materiaisSaoDeTodosEOProfessorSoApagaOQuePediu() {
    Cliente s = como(Cargo.SECRETARIA);
    Resposta r = s.pedir("POST", ROTA + "/materiais", COLA);
    assertThat(r.corpo().path("materiais").path(0).path("nome").asString()).isEqualTo("Cola");
    Map<String, Object> vazio = Map.of("nome", " ", "quantidade", "", "professor", "");
    assertThat(s.pedir("POST", ROTA + "/materiais", vazio).codigo()).isEqualTo("dados_invalidos");

    Cliente p = como("rui");
    JsonNode l = p.pedir("POST", ROTA + "/materiais", COLA).corpo().path("materiais");
    assertThat(l.valueStream().map(m -> m.path("podeMudar").asBoolean()).toList())
        .containsExactly(false, true);
    long daSecretaria = l.path(0).path("id").asLong();
    long dele = l.path(1).path("id").asLong();
    assertThat(p.pedir("DELETE", ROTA + "/materiais/" + daSecretaria, null).status())
        .isEqualTo(403);
    r = p.pedir("DELETE", ROTA + "/materiais/" + dele, null);
    assertThat(r.corpo().path("materiais")).hasSize(1);
    assertThat(p.pedir("DELETE", ROTA + "/materiais/" + dele, null).status()).isEqualTo(404);
    assertThat(contar("auditoria WHERE modulo = 'gerador' AND registro_tipo = 'material'"))
        .isEqualTo(3);
  }

  @Test
  void pedidoDeLivroConfereDatasELivro() {
    Cliente s = como(Cargo.SECRETARIA);
    String rota = ROTA + "/livros";
    Resposta r = s.pedir("POST", rota, pedido(beto, 2, "", ""));
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    JsonNode p = r.corpo().path("pedidos").path(0);
    assertThat(p.path("aluno").asString()).isEqualTo("Beto Fictício");
    assertThat(p.path("chegada").asString()).isEmpty();
    String um = rota + "/" + p.path("id").asLong();
    for (var errado :
        List.of(
            pedido(999, 2, "", ""),
            pedido(beto, 999, "", ""),
            // O livro a definir ocupa lugar, mas não se compra.
            pedido(beto, 21, "", ""),
            pedido(beto, 2, "2027-02-10", "2027-02-09"),
            pedido(beto, 2, "10/02/2027", "")))
      assertThat(s.pedir("PUT", um, errado).codigo()).as("" + errado).isEqualTo("dados_invalidos");
    r = s.pedir("PUT", um, pedido(beto, 2, "2027-02-10", "2027-02-10"));
    assertThat(r.corpo().path("pedidos").path(0).path("entrega").asString())
        .isEqualTo("2027-02-10");
    assertThat(s.pedir("DELETE", um, null).corpo().path("pedidos")).isEmpty();
    assertThat(contar("auditoria WHERE registro_tipo = 'pedidoLivro' AND pessoa_id = " + beto))
        .isEqualTo(3);
  }

  @Test
  void professorNaoAlcancaPedidoDeAlunoDeOutraTurma() {
    String rota = ROTA + "/livros";
    Cliente s = como(Cargo.SECRETARIA);
    s.pedir("POST", rota, pedido(beto, 2, "", ""));
    JsonNode l = s.pedir("POST", rota, pedido(ana, 2, "", "")).corpo().path("pedidos");
    long doBeto = l.path(0).path("id").asLong();
    long daAna = l.path(1).path("id").asLong();

    Cliente p = como("rui");
    l = ver(p).path("pedidos");
    assertThat(l).hasSize(1);
    assertThat(l.path(0).path("podeMudar").asBoolean()).isFalse();
    assertThat(p.pedir("DELETE", rota + "/" + doBeto, null).status()).isEqualTo(404);
    assertThat(p.pedir("PUT", rota + "/" + doBeto, pedido(ana, 2, "", "")).status()).isEqualTo(404);
    // Vê o da aluna dele, mas quem pediu foi a secretaria.
    assertThat(p.pedir("DELETE", rota + "/" + daAna, null).status()).isEqualTo(403);
    assertThat(p.pedir("POST", rota, pedido(beto, 2, "", "")).codigo())
        .isEqualTo("dados_invalidos");
    l = p.pedir("POST", rota, pedido(ana, 3, "", "")).corpo().path("pedidos");
    long dele = l.path(1).path("id").asLong();
    // Nem passa o próprio pedido para aluno que não é dele.
    assertThat(p.pedir("PUT", rota + "/" + dele, pedido(beto, 3, "", "")).codigo())
        .isEqualTo("dados_invalidos");
    assertThat(p.pedir("DELETE", rota + "/" + dele, null).status()).isEqualTo(200);
  }

  @Test
  void pedidoSaiNaExportacaoESomeNaAnonimizacao() {
    Cliente d = como(Cargo.DIRECAO);
    d.pedir("POST", ROTA + "/livros", pedido(ana, 2, "2027-02-10", ""));
    d.pedir("POST", ROTA + "/livros", pedido(beto, 2, "", ""));
    // Quem pagou o livro do Beto foi a Ana.
    dono.sql(
            "UPDATE pedido_livro SET valor = 18990, pagador = 'Ana Fictícia', forma = 'PIX',"
                + " pedido_em = current_date")
        .update();
    Resposta e = d.pedir("POST", "/api/lgpd/exportacao", Map.of("tipo", "alunos", "id", ana));
    JsonNode s =
        e.corpo()
            .valueStream()
            .filter(x -> x.path("id").asString().equals("pedidos_livros"))
            .findFirst()
            .orElseThrow();
    assertThat(s.path("linhas")).hasSize(1);
    assertThat(s.path("linhas").path(0).toString()).contains("2027-02-10", "189.9", "PIX");

    dono.sql("UPDATE vinculo SET fim = current_date, saida = 'RETIRADA' WHERE aluno_id = " + ana)
        .update();
    dono.sql("UPDATE aluno SET situacao = 'INATIVO' WHERE id = " + ana).update();
    Resposta r =
        d.pedir(
            "POST",
            "/api/lgpd/anonimizacao",
            Map.of("tipo", "alunos", "id", ana, "senha", SENHA, "palavra", "ANONIMIZAR"));
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    assertThat(contar("pedido_livro")).isEqualTo(1);
    assertThat(contar("pedido_livro WHERE pagador LIKE 'Ana%'")).isZero();
    assertThat(d.pedir("POST", ROTA + "/livros", pedido(ana, 2, "", "")).codigo())
        .isEqualTo("dados_invalidos");
  }
}
