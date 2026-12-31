package br.com.cca.gestao.clube;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class ClubeTest extends ComTurma {
  private long daniel;
  private long outra;
  private long um;
  private long dois;
  private long ana;
  private long beto;
  private long caio;
  private Cliente s;

  @BeforeEach
  void preparar() {
    daniel = ids.get(Cargo.PROFESSOR);
    outra = pessoa(Cargo.PROFESSOR, "outra");
    um = turma("Um", daniel, "08:00", "09:00");
    dois = turma("Dois", outra, "10:00", "11:00");
    ana = aluno("Ana", um);
    beto = aluno("Beto", um);
    caio = aluno("Caio", dois);
    s = como(Cargo.SECRETARIA);
  }

  private Map<String, Object> dados(Object... campos) {
    Map<String, Object> d = new HashMap<>();
    d.put("data", HOJE.toString());
    d.put("inicio", "18:00");
    d.put("fim", "19:00");
    d.put("tema", " Viagens ");
    d.put("idioma", "Inglês");
    d.put("professorId", daniel);
    for (int i = 0; i < campos.length; i += 2) d.put((String) campos[i], campos[i + 1]);
    return d;
  }

  private long criar(Object... campos) {
    Resposta r = s.pedir("POST", "/api/clube", dados(campos));
    assertThat(r.status()).as(r.corpo().toString()).isEqualTo(200);
    return dono.sql("SELECT max(id) FROM encontro").query(Long.class).single();
  }

  private static String falha(Resposta r) {
    return r.status() == 200 ? "aceitou" : r.codigo();
  }

  private static Resposta marcar(Cliente c, long id, long aluno, boolean venceu) {
    return c.pedir("PUT", "/api/clube/" + id + "/presencas/" + aluno, Map.of("venceu", venceu));
  }

  private static Resposta tirar(Cliente c, long id, long aluno) {
    return c.pedir("DELETE", "/api/clube/" + id + "/presencas/" + aluno, null);
  }

  private static List<Long> ids(JsonNode lista) {
    return lista.valueStream().map(x -> x.path("id").asLong()).toList();
  }

  private static List<Integer> pontos(JsonNode folha) {
    JsonNode p = folha.path("pontos");
    return List.of(p.path("presenca").asInt(), p.path("vencedor").asInt());
  }

  @Test
  void aPresencaEUmAlunoPorVez() {
    long id = criar();
    marcar(s, id, beto, false);
    marcar(s, id, ana, true);
    var f = marcar(s, id, ana, true).corpo();
    // Na ordem em que foram marcados, sem repetir.
    assertThat(ids(f.path("presentes"))).containsExactly(beto, ana);
    assertThat(f.path("presentes").get(1).path("venceu").asBoolean()).isTrue();
    assertThat(f.path("encontro").path("tema").asString()).isEqualTo("Viagens");
    assertThat(f.path("encontro").path("registrado").asBoolean()).isTrue();
    assertThat(f.path("encontro").path("presentes").asInt()).isEqualTo(2);
    f = marcar(s, id, ana, false).corpo();
    assertThat(f.path("presentes").get(1).path("venceu").asBoolean()).isFalse();
    tirar(s, id, ana);
    f = tirar(s, id, beto).corpo();
    assertThat(f.path("encontro").path("registrado").asBoolean()).isFalse();
    assertThat(f.path("presentes")).isEmpty();
    assertThat(falha(tirar(s, id, beto))).isEqualTo("aceitou");
    assertThat(falha(marcar(s, id, 999, false))).isEqualTo("nao_encontrado");
    // A frequência da turma não muda.
    assertThat(contar("presenca")).isZero();
  }

  @Test
  void duasPessoasMarcamAoMesmoTempo() throws Exception {
    long id = criar();
    Cliente d = como(Cargo.PROFESSOR);
    try (var juntos = Executors.newFixedThreadPool(4)) {
      List<Callable<Integer>> l =
          List.of(
              () -> marcar(s, id, ana, false).status(),
              () -> marcar(d, id, beto, true).status(),
              () -> marcar(d, id, ana, false).status(),
              () -> marcar(s, id, caio, false).status());
      for (var r : juntos.invokeAll(l)) assertThat(r.get()).isEqualTo(200);
    }
    assertThat(contar("presenca_no_clube")).isEqualTo(3);
  }

  @Test
  void oValorDosPontosFicaODoDiaDaPrimeiraPresenca() {
    long id = criar();
    assertThat(pontos(s.get("/api/clube/" + id).corpo())).containsExactly(10, 5);
    marcar(s, id, ana, false);
    dono.sql("UPDATE criterio_champions SET pontos = 50 WHERE origem = 'PRESENCA'").update();
    assertThat(pontos(marcar(s, id, beto, false).corpo())).containsExactly(10, 5);
    tirar(s, id, ana);
    tirar(s, id, beto);
    assertThat(pontos(marcar(s, id, ana, false).corpo())).containsExactly(50, 5);
  }

  @Test
  void quemEstudaDoisIdiomasPontuaNaTurmaDoIdiomaDoEncontro() {
    long espanhol = turma("Tres", outra, "14:00", "15:00");
    dono.sql("UPDATE turma SET idioma_id = 2 WHERE id = ?").param(espanhol).update();
    dono.sql("UPDATE colaborador SET idiomas = '{Inglês,Espanhol}' WHERE id = ?")
        .param(daniel)
        .update();
    dono.sql("INSERT INTO vinculo (turma_id, aluno_id, idioma_id, inicio) VALUES (?, ?, 2, ?)")
        .params(espanhol, ana, HOJE.minusDays(5))
        .update();
    long ingles = criar();
    long outro = criar("idioma", "Espanhol", "inicio", "19:00", "fim", "20:00");
    var f = marcar(s, ingles, ana, false).corpo();
    assertThat(f.path("presentes").get(0).path("turmaId").asLong()).isEqualTo(um);
    assertThat(ids(f.path("alunos"))).containsExactly(ana, beto, caio);
    assertThat(f.path("semAlunos").asInt()).isZero();
    f = marcar(s, outro, ana, false).corpo();
    assertThat(f.path("presentes").get(0).path("turmaId").asLong()).isEqualTo(espanhol);
    // Quem muda de turma deixa a presença, e os pontos, na turma em que estava.
    dono.sql("UPDATE vinculo SET fim = ?, saida = 'TRANSFERENCIA' WHERE aluno_id = ?")
        .params(HOJE, beto)
        .update();
    dono.sql("UPDATE vinculo SET fim = ?, saida = 'TRANSFERENCIA' WHERE aluno_id = ?")
        .params(HOJE, ana)
        .update();
    f = s.get("/api/clube/" + ingles).corpo();
    assertThat(ids(f.path("alunos"))).containsExactly(ana, caio);
    assertThat(f.path("presentes").get(0).path("turma").asString()).isEqualTo("Um");
    assertThat(f.path("semAlunos").asInt()).isEqualTo(2);
  }

  @Test
  void oQueOEncontroRecusa() {
    long id = criar();
    assertThat(falha(novo("inicio", "20:00"))).isEqualTo("dados_invalidos");
    assertThat(falha(novo("inicio", "25:00"))).isEqualTo("dados_invalidos");
    assertThat(falha(novo("data", "2026-02-30"))).isEqualTo("dados_invalidos");
    assertThat(falha(novo("idioma", "Espanhol"))).isEqualTo("dados_invalidos");
    assertThat(falha(novo("tema", "x".repeat(81)))).isEqualTo("dados_invalidos");
    assertThat(falha(novo("professorId", ids.get(Cargo.SECRETARIA)))).isEqualTo("dados_invalidos");
    assertThat(falha(novo("inicio", "18:30", "fim", "19:30"))).isEqualTo("encontro_repetido");
    // Terminar na hora em que o outro começa não é conflito; outro professor também não.
    assertThat(falha(novo("inicio", "19:00", "fim", "20:00"))).isEqualTo("aceitou");
    assertThat(falha(novo("professorId", outra))).isEqualTo("aceitou");

    long depois = criar("data", HOJE.plusDays(3).toString());
    assertThat(ids(s.get("/api/clube").corpo().path("proximos"))).containsExactly(depois);
    assertThat(falha(marcar(s, depois, ana, false))).isEqualTo("encontro_futuro");

    marcar(s, id, ana, false);
    assertThat(falha(mudar(id, "data", HOJE.plusDays(1).toString())))
        .isEqualTo("encontro_com_presenca");
    dono.sql("UPDATE colaborador SET idiomas = '{Inglês,Espanhol}'").update();
    assertThat(falha(mudar(id, "idioma", "Espanhol"))).isEqualTo("encontro_com_presenca");
    assertThat(falha(mudar(id, "tema", "Filmes"))).isEqualTo("aceitou");
    assertThat(contar("presenca_no_clube")).isEqualTo(1);
    // Quem saiu da escola continua no encontro antigo, mas não entra em um novo.
    dono.sql("UPDATE colaborador SET ativo = false WHERE id = ?").param(daniel).update();
    assertThat(falha(mudar(id, "tema", "Música"))).isEqualTo("aceitou");
    assertThat(falha(novo("data", HOJE.minusDays(9).toString()))).isEqualTo("dados_invalidos");
    assertThat(falha(s.pedir("DELETE", "/api/clube/" + id, null))).isEqualTo("aceitou");
    assertThat(contar("presenca_no_clube")).isZero();
  }

  private Resposta novo(Object... campos) {
    return s.pedir("POST", "/api/clube", dados(campos));
  }

  private Resposta mudar(long id, Object... campos) {
    return s.pedir("PUT", "/api/clube/" + id, dados(campos));
  }

  @Test
  void oProfessorAlcancaSoOsDele() {
    long alheio = criar("professorId", outra);
    long meu = criar();
    Cliente p = como(Cargo.PROFESSOR);
    var painel = p.get("/api/clube").corpo();
    assertThat(ids(painel.path("passados"))).containsExactly(meu);
    assertThat(ids(painel.path("professores"))).containsExactly(daniel);
    assertThat(p.get("/api/clube/" + alheio).status()).isEqualTo(404);
    assertThat(marcar(p, alheio, ana, false).status()).isEqualTo(404);
    assertThat(p.pedir("DELETE", "/api/clube/" + alheio, null).status()).isEqualTo(404);
    var r = p.pedir("POST", "/api/clube", dados("professorId", outra, "data", "2026-01-05"));
    assertThat(r.status()).isEqualTo(403);
    // Nem passa um encontro dele para outra pessoa.
    r = p.pedir("PUT", "/api/clube/" + meu, dados("professorId", outra, "inicio", "17:00"));
    assertThat(r.status()).isEqualTo(403);
    // Vê alunos de outras turmas, só com nome e turma.
    var alunos = p.get("/api/clube/" + meu).corpo().path("alunos");
    assertThat(ids(alunos)).contains(caio);
    assertThat(alunos.get(0).propertyNames())
        .containsExactlyInAnyOrder("id", "nome", "turmaId", "turma", "emoji");
    marcar(p, meu, caio, true);
    assertThat(p.get("/api/clube/alunos/" + caio).status()).isEqualTo(404);
    var idas = s.get("/api/clube/alunos/" + caio).corpo();
    assertThat(idas.get(0).path("venceu").asBoolean()).isTrue();
    assertThat(idas.get(0).path("turma").asString()).isEqualTo("Dois");
    assertThat(p.get("/api/clube/alunos/" + ana).corpo()).isEmpty();
  }

  @Test
  void apareceNoInicioDeQuemDaOEncontro() {
    criar("professorId", outra);
    long futuro = criar("data", HOJE.plusDays(30).toString());
    long hoje = criar("inicio", "00:00", "fim", "23:59");
    marcar(s, hoje, ana, false);
    long esquecido = criar("data", HOJE.minusDays(2).toString());
    marcar(s, criar("data", HOJE.minusDays(1).toString()), ana, false);
    criar("data", HOJE.minusDays(20).toString());
    var l = como(Cargo.PROFESSOR).get("/api/aulas/minhas").corpo().path("clube");
    assertThat(ids(l)).containsExactly(esquecido, hoje, futuro);
    assertThat(l.valueStream().map(e -> e.path("pendente").asBoolean()))
        .containsExactly(true, false, false);
    assertThat(l.valueStream().map(e -> e.path("agora").asBoolean()))
        .containsExactly(false, true, false);
  }

  @Test
  void ficaNaAuditoriaENaCopiaDosDados() {
    long id = criar();
    marcar(s, id, ana, true);
    assertThat(
            dono.sql("SELECT count(*) FROM auditoria WHERE modulo = 'clube' AND pessoa_id = ?")
                .param(ana)
                .query(Long.class)
                .single())
        .isEqualTo(1);
    var copia =
        como(Cargo.DIRECAO)
            .pedir("POST", "/api/lgpd/exportacao", Map.of("tipo", "alunos", "id", ana));
    assertThat(copia.corpo().toString()).contains("VENCEU").contains("Viagens");
    s.pedir("DELETE", "/api/clube/" + id, null);
    assertThat(
            dono.sql("SELECT count(*) FROM auditoria WHERE modulo = 'clube' AND acao = 'EXCLUIU'")
                .query(Long.class)
                .single())
        .isEqualTo(1);
  }

  @Test
  void idiomaDeUmEncontroNaoPodeSerApagado() {
    dono.sql("INSERT INTO idioma (nome, niveis, ordem) VALUES ('Alemão', '{A1}', 2)").update();
    dono.sql("UPDATE colaborador SET idiomas = '{Alemão}' WHERE id = ?").param(daniel).update();
    criar("idioma", "Alemão");
    dono.sql("UPDATE colaborador SET idiomas = '{Inglês}' WHERE id = ?").param(daniel).update();
    List<String> niveis = List.of("A1", "A2", "B1", "B2", "C1", "C2");
    var semEle =
        List.of(
            Map.of("nome", "Inglês", "ativo", true, "niveis", niveis),
            Map.of("nome", "Espanhol", "ativo", true, "niveis", niveis));
    Cliente d = como(Cargo.DIRECAO);
    assertThat(falha(d.pedir("PUT", "/api/configuracoes/idiomas", semEle)))
        .isEqualTo("idioma_em_uso");
    dono.sql("DELETE FROM encontro").update();
    assertThat(falha(d.pedir("PUT", "/api/configuracoes/idiomas", semEle))).isEqualTo("aceitou");
  }
}
