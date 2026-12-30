package br.com.cca.gestao.frequencia;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.valor.Datas;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class FrequenciaTest extends ComServidor {
  private static final LocalDate HOJE = Datas.hoje();
  private static final LocalDate ONTEM = HOJE.minusDays(1);
  private static final String TODO_DIA = "[1,2,3,4,5,6]";

  private long daniel;
  private long outra;
  private long turma;
  private long ana;
  private long beto;
  private Cliente p;
  private Cliente c;

  @BeforeEach
  void preparar() {
    daniel = ids.get(Cargo.PROFESSOR);
    outra = pessoa(Cargo.PROFESSOR, "outra");
    dono.sql("UPDATE colaborador SET idiomas = '{Inglês}' WHERE tipo = 'PROFESSOR'").update();
    // Três anos, para o teste passar também na virada do ano.
    for (int a = HOJE.getYear() - 1; a <= HOJE.getYear() + 1; a++)
      dono.sql("INSERT INTO ano_letivo (ano, inicio, fim) VALUES (?, ?, ?)")
          .params(a, LocalDate.of(a, 1, 1), LocalDate.of(a, 12, 31))
          .update();
    turma = turma("Um", daniel, "00:00", "23:59");
    ana = aluno("Ana", turma);
    beto = aluno("Beto", turma);
    p = como(Cargo.PROFESSOR);
    c = como(Cargo.COORDENACAO);
  }

  /** Aula de segunda a sábado, no livro Interchange 3. */
  private long turma(String nome, long professor, String inicio, String fim) {
    long id =
        dono.sql(
                """
                INSERT INTO turma (codigo, nome, emoji, idioma_id, ano, capacidade, horarios, situacao)
                SELECT 'T' || (SELECT count(*) FROM turma), ?, '', 1, ?, 10,
                  jsonb_agg(jsonb_build_object('dia', d::int, 'inicio', ?::text, 'fim', ?::text)), 'ATIVA'
                FROM jsonb_array_elements_text(?::jsonb) d RETURNING id
                """)
            .params(nome, HOJE.getYear() - 1, inicio, fim, TODO_DIA)
            .query(Long.class)
            .single();
    dono.sql(
            """
            INSERT INTO turma_ciclo (turma_id, ciclo, livro_id, professor_id, esquema_id, inicio)
            SELECT ?, 1, 4, ?, id, ? FROM esquema_avaliacao WHERE livro_id = 4 AND situacao = 'ATIVO'
            """)
        .params(id, professor, HOJE.minusDays(30))
        .update();
    return id;
  }

  private long aluno(String nome, long turma) {
    long id =
        dono.sql(
                """
                INSERT INTO aluno (codigo, nome, nome_busca, nascimento, endereco, entrada, situacao,
                  exige_nivelamento)
                VALUES ('A' || (SELECT count(*) FROM aluno), ?, lower(?), '1990-01-01',
                  '{"cep":"","logradouro":"","numero":"","complemento":"","bairro":"","cidade":"","uf":""}',
                  '2026-01-01', 'ATIVO', false) RETURNING id
                """)
            .params(nome, nome)
            .query(Long.class)
            .single();
    entrar(id, turma);
    return id;
  }

  private void entrar(long aluno, long turma) {
    dono.sql("INSERT INTO vinculo (turma_id, aluno_id, idioma_id, inicio) VALUES (?, ?, 1, ?)")
        .params(turma, aluno, HOJE.minusDays(30))
        .update();
    dono.sql("INSERT INTO vinculo_ciclo SELECT max(id), 1, 1 FROM vinculo").update();
  }

  private String rota(LocalDate dia) {
    return "/api/turmas/" + turma + "/aulas/" + dia;
  }

  private static Map<String, Object> marca(long aluno, String situacao, String texto) {
    return Map.of("alunoId", aluno, "situacao", situacao, "justificativa", texto);
  }

  private static Map<String, Object> aula(List<?> presencas, Object... campos) {
    Map<String, Object> a = new HashMap<>();
    a.put("presencas", presencas);
    a.put("conteudo", " Unit 3 ");
    a.put("atividades", "");
    a.put("observacao", "");
    a.put("tarefa", "");
    a.put("tarefaPaginas", null);
    a.put("tarefaUnidade", null);
    a.put("paginas", null);
    for (int i = 0; i < campos.length; i += 2) a.put((String) campos[i], campos[i + 1]);
    return a;
  }

  /** Ana presente; Beto como vier. */
  private Resposta chamada(LocalDate dia, String beto, Object... campos) {
    String texto = beto.equals("JUSTIFICADO") ? "Atestado" : "";
    return p.pedir(
        "POST",
        rota(dia),
        aula(List.of(marca(ana, "PRESENTE", ""), marca(this.beto, beto, texto)), campos));
  }

  private static String falha(Resposta r) {
    return r.status() == 200 ? "aceitou" : r.codigo();
  }

  @Test
  void aChamadaSalvaMarcaAAulaComoDada() {
    var antes = p.get(rota(HOJE)).corpo();
    assertThat(antes.path("registro").isNull()).isTrue();
    assertThat(antes.path("podeRegistrar").asBoolean()).isTrue();
    assertThat(antes.path("alunos")).hasSize(2);
    assertThat(antes.path("alunos").get(0).path("situacao").isNull()).isTrue();
    assertThat(antes.path("unidades").asInt()).isEqualTo(16);
    var r = chamada(HOJE, "AUSENTE", "paginas", Map.of("de", 5, "ate", 9)).corpo();
    assertThat(r.path("registro").path("por").asString()).isEqualTo("professor");
    assertThat(r.path("conteudo").asString()).isEqualTo("Unit 3");
    assertThat(r.path("alunos").get(1).path("situacao").asString()).isEqualTo("AUSENTE");
    assertThat(p.get(rota(HOJE)).corpo()).isEqualTo(r);
    assertThat(falha(chamada(HOJE, "PRESENTE"))).isEqualTo("aula_registrada");
    var lista = p.get("/api/turmas/" + turma + "/aulas").corpo().path("aulas");
    assertThat(lista.get(0).path("faltas").asInt()).isEqualTo(1);
    // A página seguinte à última já feita.
    var amanha = p.get(rota(HOJE.plusDays(1))).corpo();
    assertThat(amanha.path("futura").asBoolean()).isTrue();
    assertThat(amanha.path("livroPaginas").path("proxima").asInt()).isEqualTo(10);
  }

  @Test
  void recusaChamadaErrada() {
    assertThat(falha(chamada(HOJE.plusDays(1), "AUSENTE"))).isEqualTo("aula_futura");
    var a = marca(ana, "PRESENTE", "");
    var b = marca(beto, "PRESENTE", "");
    assertThat(falha(p.pedir("POST", rota(HOJE), aula(List.of(a)))))
        .isEqualTo("chamada_desatualizada");
    assertThat(falha(p.pedir("POST", rota(HOJE), aula(List.of(a, marca(999, "PRESENTE", ""))))))
        .isEqualTo("chamada_desatualizada");
    for (var ruim :
        List.of(
            aula(List.of(a, a)),
            aula(List.of(a, marca(beto, "JUSTIFICADO", "  "))),
            aula(List.of(a, marca(beto, "OUTRA", ""))),
            aula(List.of(a, b), "paginas", Map.of("de", 9, "ate", 5)),
            aula(List.of(a, b), "tarefa", "Ler"),
            aula(List.of(a, b), "tarefa", "Ler", "tarefaUnidade", 17)))
      assertThat(p.pedir("POST", rota(HOJE), ruim).status()).as(ruim.toString()).isEqualTo(400);
    for (String dia : List.of("2026-02-30", "x", (HOJE.getYear() - 3) + "-05-05"))
      assertThat(p.get("/api/turmas/" + turma + "/aulas/" + dia).status()).isEqualTo(404);
    assertThat(contar("aula")).isZero();
  }

  @Test
  void aListaEADeQuemEstavaNaTurmaNoDia() {
    dono.sql("UPDATE vinculo SET fim = ?, saida = 'RETIRADA' WHERE aluno_id = ?")
        .params(HOJE, beto)
        .update();
    assertThat(p.get(rota(HOJE)).corpo().path("alunos")).hasSize(1);
    assertThat(p.get(rota(ONTEM)).corpo().path("alunos")).hasSize(2);
  }

  @Test
  void justificadaSaiDaContaEAbaixoDoLimiteEntraEmAlerta() {
    chamada(HOJE, "JUSTIFICADO");
    var l = c.get("/api/frequencia").corpo();
    assertThat(l.path("limite").asInt()).isEqualTo(70);
    assertThat(l.path("alunos").get(1).path("percentual").isNull()).isTrue();
    assertThat(l.path("alunos").get(1).path("justificadas").asInt()).isEqualTo(1);
    corrigir(c, beto, "AUSENTE");
    l = c.get("/api/frequencia").corpo();
    assertThat(l.path("alunos").get(1).path("alerta").asBoolean()).isTrue();
    var t = l.path("turmas").get(0);
    assertThat(t.path("emAlerta").asInt()).isEqualTo(1);
    assertThat(t.path("aulas").asInt()).isEqualTo(1);
    assertThat(t.path("percentual").asDouble()).isEqualTo(50);
    var fora = c.get("/api/frequencia?ate=" + ONTEM).corpo();
    assertThat(fora.path("turmas").get(0).path("aulas").asInt()).isZero();
    // Na ficha do aluno também, e quem troca de turma leva a sua.
    long nova = turma("Dois", outra, "08:00", "09:00");
    dono.sql("UPDATE vinculo SET fim = ?, saida = 'TRANSFERENCIA' WHERE aluno_id = ?")
        .params(HOJE, beto)
        .update();
    entrar(beto, nova);
    var ficha = c.get("/api/alunos/" + beto).corpo().path("frequencia");
    assertThat(ficha).hasSize(1);
    assertThat(ficha.get(0).path("faltas").asInt()).isEqualTo(1);
    assertThat(c.get("/api/frequencia").corpo().toString()).contains("\"turma\":\"Dois\"");
  }

  private Resposta corrigir(Cliente x, long aluno, String para) {
    String texto = para.equals("JUSTIFICADO") ? "Atestado" : "";
    return x.pedir(
        "POST",
        rota(HOJE) + "/correcoes",
        Map.of("presencas", List.of(marca(aluno, para, texto)), "motivo", "Engano"));
  }

  @Test
  void correcaoDoProfessorSoValeDepoisDeAprovada() {
    chamada(HOJE, "AUSENTE");
    assertThat(falha(corrigir(p, beto, "AUSENTE"))).isEqualTo("correcao_vazia");
    assertThat(falha(corrigir(p, 999, "AUSENTE"))).isEqualTo("dados_invalidos");
    var r = corrigir(p, beto, "PRESENTE").corpo();
    assertThat(r.path("alunos").get(1).path("situacao").asString()).isEqualTo("AUSENTE");
    assertThat(r.path("correcoes").get(0).path("situacao").asString()).isEqualTo("PENDENTE");
    assertThat(falha(corrigir(c, ana, "AUSENTE"))).isEqualTo("correcao_pendente");
    assertThat(p.get("/api/correcoes").status()).isEqualTo(403);
    var fila = c.get("/api/correcoes").corpo();
    assertThat(fila.get(0).path("mudancas").get(0).path("aluno").asString()).isEqualTo("Beto");
    String decisao = "/api/correcoes/" + fila.get(0).path("id").asLong();
    assertThat(c.pedir("POST", decisao, Map.of("aprovar", true)).corpo()).isEmpty();
    assertThat(falha(c.pedir("POST", decisao, Map.of("aprovar", false))))
        .isEqualTo("correcao_decidida");
    r = p.get(rota(HOJE)).corpo();
    assertThat(r.path("alunos").get(1).path("situacao").asString()).isEqualTo("PRESENTE");
    assertThat(contar("auditoria WHERE campos::text LIKE '%presencas%' AND pessoa_id = ?", beto))
        .isEqualTo(1);
    // Recusada não muda nada; a coordenação corrige direto.
    corrigir(p, beto, "AUSENTE");
    long id = c.get("/api/correcoes").corpo().get(0).path("id").asLong();
    c.pedir("POST", "/api/correcoes/" + id, Map.of("aprovar", false));
    assertThat(p.get(rota(HOJE)).corpo().path("alunos").get(1).path("situacao").asString())
        .isEqualTo("PRESENTE");
    r = corrigir(c, beto, "AUSENTE").corpo();
    assertThat(r.path("alunos").get(1).path("situacao").asString()).isEqualTo("AUSENTE");
    assertThat(r.path("correcoes")).hasSize(3);
  }

  @Test
  void secretariaJustificaMasNaoFazChamada() {
    Cliente s = como(Cargo.SECRETARIA);
    var boa = aula(List.of(marca(ana, "PRESENTE", ""), marca(beto, "AUSENTE", "")));
    assertThat(s.pedir("POST", rota(HOJE), boa).status()).isEqualTo(403);
    chamada(HOJE, "AUSENTE");
    assertThat(justificar(s, ana)).isEqualTo("falta_inexistente");
    assertThat(corrigir(s, beto, "PRESENTE").status()).isEqualTo(403);
    assertThat(justificar(s, beto)).isEqualTo("aceitou");
    var a = s.get(rota(HOJE)).corpo().path("alunos").get(1);
    assertThat(a.path("justificativa").asString()).isEqualTo("Atestado");
    // O motivo, que pode ser de saúde, não vai para a auditoria.
    assertThat(contar("auditoria WHERE campos::text LIKE '%Atestado%'")).isZero();
    assertThat(s.pedir("DELETE", rota(HOJE), null).status()).isEqualTo(403);
  }

  private String justificar(Cliente x, long aluno) {
    return falha(
        x.pedir(
            "POST", rota(HOJE) + "/justificativas", Map.of("alunoId", aluno, "texto", "Atestado")));
  }

  @Test
  void coordenacaoExcluiAulaDoDiaErrado() {
    chamada(HOJE, "JUSTIFICADO");
    corrigir(p, ana, "AUSENTE");
    assertThat(p.pedir("DELETE", rota(HOJE), null).status()).isEqualTo(403);
    var r = c.pedir("DELETE", rota(HOJE), null);
    assertThat(r.corpo().path("registro").isNull()).as(r.corpo().toString()).isTrue();
    assertThat(contar("aula") + contar("presenca") + contar("correcao")).isZero();
    assertThat(c.get("/api/turmas/" + turma).corpo().path("movimentos").toString())
        .contains("AULA_EXCLUIDA");
    assertThat(falha(chamada(HOJE, "AUSENTE"))).isEqualTo("aceitou");
  }

  @Test
  void professorSoAlcancaAsProprias() {
    chamada(HOJE, "AUSENTE");
    Cliente o = como("outra");
    assertThat(o.get(rota(HOJE)).status()).isEqualTo(404);
    assertThat(o.get("/api/turmas/" + turma + "/aulas").status()).isEqualTo(404);
    assertThat(o.get("/api/frequencia").corpo().path("alunos")).isEmpty();
    dono.sql(
            """
            INSERT INTO substituicao (turma_id, substituto_id, titular_id, inicio, fim, motivo, por)
            VALUES (?, ?, ?, ?, ?, 'x', 'y')
            """)
        .params(turma, outra, daniel, HOJE, HOJE.plusDays(2))
        .update();
    // O substituto vê tudo da turma, mas só registra os dias dele.
    assertThat(o.get(rota(HOJE)).corpo().path("podeRegistrar").asBoolean()).isTrue();
    assertThat(o.get(rota(ONTEM)).corpo().path("podeRegistrar").asBoolean()).isFalse();
    var boa = aula(List.of(marca(ana, "PRESENTE", ""), marca(beto, "AUSENTE", "")));
    assertThat(o.pedir("POST", rota(ONTEM), boa).status()).isEqualTo(403);
    dono.sql("DELETE FROM substituicao").update();
    dono.sql("UPDATE turma SET situacao = 'ENCERRADA'").update();
    assertThat(p.get(rota(HOJE)).status()).isEqualTo(200);
    assertThat(falha(chamada(ONTEM, "AUSENTE"))).isEqualTo("turma_encerrada");
  }

  @Test
  void aulasSemChamadaDosUltimosDias() {
    var m = p.get("/api/aulas/minhas").corpo();
    // Sete dias para trás têm seis aulas: no domingo não há.
    assertThat(m.path("semRegistro")).hasSize(6);
    assertThat(m.path("proxima").path("alunos").asInt()).isEqualTo(2);
    LocalDate dia = LocalDate.parse(m.path("semRegistro").get(0).path("data").asString());
    chamada(dia, "AUSENTE");
    assertThat(p.get("/api/aulas/minhas").corpo().path("semRegistro")).hasSize(5);
    assertThat(como("outra").get("/api/aulas/minhas").corpo().path("semRegistro")).isEmpty();
    assertThat(como(Cargo.SECRETARIA).get("/api/aulas/minhas").status()).isEqualTo(403);
  }

  @Test
  void aTarefaEConferidaNaAulaSeguinte() {
    chamada(ONTEM, "PRESENTE", "tarefa", "Ler", "tarefaUnidade", 3);
    var hoje = p.get(rota(HOJE)).corpo();
    assertThat(hoje.path("tarefaUnidade").asInt()).isEqualTo(3);
    assertThat(hoje.path("tarefaAnterior").path("texto").asString()).isEqualTo("Ler");
    assertThat(falha(conferir(ONTEM.minusDays(1), ana))).isEqualTo("tarefa_desatualizada");
    assertThat(falha(conferir(ONTEM, 999))).isEqualTo("dados_invalidos");
    var r = conferir(ONTEM, ana).corpo().path("tarefaAnterior").path("alunos");
    assertThat(r.get(0).path("situacao").asString()).isEqualTo("PARTE");
    assertThat(r.get(1).path("situacao").isNull()).isTrue();
    chamada(HOJE, "AUSENTE");
    r = p.get(rota(HOJE)).corpo().path("tarefaAnterior").path("alunos");
    assertThat(r.get(1).path("faltou").asBoolean()).isTrue();
    // Com o livro fechado, a tarefa que conta na nota não muda mais.
    dono.sql(
            """
            UPDATE turma_ciclo SET fim = '%s';
            INSERT INTO turma_ciclo (turma_id, ciclo, livro_id, professor_id, inicio)
              SELECT turma_id, 2, 5, professor_id, fim FROM turma_ciclo;
            """
                .formatted(ONTEM))
        .update();
    assertThat(falha(conferir(ONTEM, beto))).isEqualTo("tarefa_livro_fechado");
  }

  private Resposta conferir(LocalDate origem, long aluno) {
    return p.pedir(
        "PUT",
        rota(HOJE) + "/tarefa",
        Map.of(
            "origem", origem.toString(),
            "entregas", List.of(Map.of("alunoId", aluno, "situacao", "PARTE"))));
  }

  @Test
  void duasChamadasAoMesmoTempoGravamUmaSo() throws Exception {
    var boa = aula(List.of(marca(ana, "PRESENTE", ""), marca(beto, "AUSENTE", "")));
    List<Callable<Integer>> juntos = new ArrayList<>();
    for (int i = 0; i < 3; i++) {
      Cliente x = como(Cargo.PROFESSOR);
      juntos.add(() -> x.pedir("POST", rota(HOJE), boa).status());
    }
    try (var varios = Executors.newFixedThreadPool(3)) {
      var l = new ArrayList<Integer>();
      for (var f : varios.invokeAll(juntos)) l.add(f.get());
      assertThat(l).containsExactlyInAnyOrder(200, 409, 409);
    }
  }

  // ───────────── Reposições ─────────────

  private Resposta repor(
      Cliente x, long aluno, long professor, LocalDate dia, String inicio, String fim) {
    return x.pedir(
        "POST",
        "/api/reposicoes",
        Map.of(
            "alunoId",
            aluno,
            "turmaId",
            turma,
            "dataFalta",
            HOJE.toString(),
            "professorId",
            professor,
            "data",
            dia.toString(),
            "inicio",
            inicio,
            "fim",
            fim));
  }

  /** As turmas passam a ter aula só de manhã, para sobrar horário. */
  private void soDeManha() {
    dono.sql(
            "UPDATE turma SET horarios = replace(replace(horarios::text, '00:00', '08:00'),"
                + " '23:59', '09:00')::jsonb")
        .update();
  }

  private static Resposta resultado(Cliente x, long id, boolean veio) {
    return x.pedir(
        "PUT", "/api/reposicoes/" + id + "/resultado", Map.of("veio", veio, "feito", "Unit 3"));
  }

  @Test
  void faltaRepostaValePresencaEAChamadaFicaComoFoi() {
    soDeManha();
    chamada(HOJE, "AUSENTE");
    assertThat(falha(repor(c, beto, outra, HOJE, "15:00", "16:00")))
        .isEqualTo("reposicao_sem_falta");
    justificar(p, beto);
    assertThat(c.get("/api/reposicoes").corpo().path("faltas").get(0).path("perdeu").asString())
        .isEqualTo("Unit 3");
    var m = repor(c, beto, outra, HOJE, "15:00", "16:00").corpo();
    assertThat(m.path("faltas")).isEmpty();
    long id = m.path("marcadas").get(0).path("id").asLong();
    assertThat(falha(repor(c, beto, outra, HOJE, "17:00", "18:00")))
        .isEqualTo("reposicao_sem_falta");
    // O titular vê, mas quem confirma é quem deu a aula ou a gestão.
    assertThat(resultado(p, id, true).status()).isEqualTo(403);
    Cliente o = como("outra");
    assertThat(o.get("/api/aulas/minhas").corpo().path("reposicoes")).hasSize(1);
    assertThat(falha(resultado(o, id, false))).isEqualTo("aceitou");
    long nova =
        repor(c, beto, outra, HOJE, "17:00", "18:00")
            .corpo()
            .path("marcadas")
            .get(0)
            .path("id")
            .asLong();
    assertThat(falha(resultado(o, id, true))).isEqualTo("reposicao_repetida");
    assertThat(falha(resultado(o, nova, true))).isEqualTo("aceitou");
    assertThat(falha(c.pedir("DELETE", "/api/reposicoes/" + nova, null)))
        .isEqualTo("reposicao_confirmada");

    var f = c.get("/api/frequencia").corpo().path("alunos").get(1);
    assertThat(f.path("presencas").asInt()).isEqualTo(1);
    assertThat(f.path("justificadas").asInt()).isZero();
    var a = c.get(rota(HOJE)).corpo().path("alunos").get(1);
    assertThat(a.path("situacao").asString()).isEqualTo("JUSTIFICADO");
    assertThat(a.path("reposicao").path("feita").asBoolean()).isTrue();
    // Primeiro se corrige a reposição.
    assertThat(falha(corrigir(c, beto, "PRESENTE"))).isEqualTo("falta_reposta");
    assertThat(falha(c.pedir("DELETE", rota(HOJE), null))).isEqualTo("falta_reposta");
    resultado(c, nova, false);
    assertThat(falha(corrigir(c, beto, "PRESENTE"))).isEqualTo("aceitou");
    assertThat(contar("reposicao")).isZero();
  }

  @Test
  void ninguemFicaEmDoisLugares() {
    soDeManha();
    turma("Tarde", outra, "14:00", "15:00");
    dono.sql(
            """
            INSERT INTO aula (turma_id, ciclo, data, conteudo, atividades, observacao, tarefa, por, em)
            VALUES (?, 1, ?, '', '', '', '', 'x', now())
            """)
        .params(turma, HOJE)
        .update();
    dono.sql("INSERT INTO presenca SELECT 1, id, 'JUSTIFICADO', 'x' FROM aluno").update();
    // Um dia com aula: domingo não tem.
    LocalDate dia = HOJE.plusDays(HOJE.plusDays(1).getDayOfWeek().getValue() == 7 ? 2 : 1);
    assertThat(falha(repor(c, beto, outra, dia, "14:30", "15:30")))
        .isEqualTo("reposicao_professor_ocupado");
    assertThat(falha(repor(c, beto, outra, dia, "08:30", "09:30")))
        .isEqualTo("reposicao_aluno_ocupado");
    assertThat(repor(c, beto, outra, HOJE.minusDays(1), "15:00", "16:00").status()).isEqualTo(400);
    assertThat(repor(c, beto, outra, dia, "16:00", "15:00").status()).isEqualTo(400);
    assertThat(repor(p, beto, outra, dia, "15:00", "16:00").status()).isEqualTo(400);
    dono.sql(
            "INSERT INTO ausencia (colaborador_id, tipo, inicio, fim, justificada)"
                + " VALUES (?, 'FERIAS', ?, ?, true)")
        .params(daniel, dia, dia)
        .update();
    assertThat(falha(repor(p, beto, daniel, dia, "15:00", "16:00")))
        .isEqualTo("reposicao_professor_ausente");
    // Os dois repõem juntos no mesmo horário; em horário cruzado, não.
    assertThat(falha(repor(c, beto, outra, dia, "15:00", "16:00"))).isEqualTo("aceitou");
    assertThat(falha(repor(c, ana, outra, dia, "15:30", "16:30")))
        .isEqualTo("reposicao_professor_ocupado");
    var r = repor(c, ana, outra, dia, "15:00", "16:00").corpo();
    assertThat(r.path("marcadas")).hasSize(2);
    long id = r.path("marcadas").get(0).path("id").asLong();
    assertThat(falha(resultado(c, id, true))).isEqualTo("reposicao_futura");
    var novo =
        Map.of("professorId", outra, "data", dia.toString(), "inicio", "18:00", "fim", "19:00");
    assertThat(falha(p.pedir("PUT", "/api/reposicoes/" + id, novo))).isEqualTo("aceitou");
    assertThat(falha(c.pedir("DELETE", "/api/reposicoes/" + id, null))).isEqualTo("aceitou");
    assertThat(c.get("/api/reposicoes?aluno=" + beto).corpo().path("marcadas")).isEmpty();
  }
}
