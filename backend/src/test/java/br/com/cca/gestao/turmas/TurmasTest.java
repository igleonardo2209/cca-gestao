package br.com.cca.gestao.turmas;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.turmas.dominio.Emoji;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class TurmasTest extends ComServidor {
  private static final String ROTA = "/api/turmas";
  private static final int ANO = Datas.hoje().getYear();
  private static final LocalDate HOJE = Datas.hoje();

  private Cliente s;
  private Cliente d;
  private long daniel;
  private long outra;

  @BeforeEach
  void preparar() {
    daniel = ids.get(Cargo.PROFESSOR);
    outra = pessoa(Cargo.PROFESSOR, "outra");
    dono.sql("UPDATE colaborador SET idiomas = '{Inglês}' WHERE tipo = 'PROFESSOR'").update();
    dono.sql("INSERT INTO ano_letivo (ano, inicio, fim) VALUES (?, ?, ?)")
        .params(ANO, LocalDate.of(ANO, 1, 1), LocalDate.of(ANO, 12, 31))
        .update();
    s = como(Cargo.SECRETARIA);
    d = como(Cargo.DIRECAO);
  }

  private static Map<String, Object> h(int dia, String inicio, String fim) {
    return Map.of("dia", dia, "inicio", inicio, "fim", fim);
  }

  private Map<String, Object> turma(String nome, Object... campos) {
    Map<String, Object> t = new HashMap<>();
    t.put("nome", nome);
    t.put("emoji", "");
    t.put("idioma", "Inglês");
    t.put("livroId", 4);
    t.put("professorId", daniel);
    t.put("ano", ANO);
    t.put("capacidade", 10);
    t.put("horarios", List.of(h(1, "14:00", "15:30")));
    for (int i = 0; i < campos.length; i += 2) t.put((String) campos[i], campos[i + 1]);
    return t;
  }

  private long criar(Map<String, Object> t) {
    Resposta r = s.pedir("POST", ROTA, t);
    assertThat(r.status()).as(r.corpo().toString()).isEqualTo(200);
    return r.corpo().path("id").asLong();
  }

  /** Um aluno ativo cursando o livro. */
  private long aluno(String nome, int idioma, int livro) {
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
    percurso(id, 0, idioma, livro);
    return id;
  }

  private void percurso(long aluno, int ordem, int idioma, int livro) {
    dono.sql(
            "INSERT INTO percurso (aluno_id, ordem, idioma_id, livro_id, situacao)"
                + " VALUES (?, ?, ?, ?, 'EM_CURSO')")
        .params(aluno, ordem, idioma, livro)
        .update();
  }

  private Resposta incluir(Cliente c, long turma, long aluno, boolean autorizar) {
    return c.pedir(
        "POST", ROTA + "/" + turma + "/alunos", Map.of("alunoId", aluno, "autorizar", autorizar));
  }

  /** Código do erro; em conflito, os tipos encontrados. */
  private static String falha(Resposta r) {
    if (r.status() == 200) return "aceitou";
    JsonNode l = r.corpo().path("dados").path("conflitos");
    if (!l.isArray()) return r.codigo();
    List<String> tipos = new ArrayList<>();
    l.forEach(c -> tipos.add(c.path("tipo").asString()));
    return String.join(",", tipos);
  }

  @Test
  void criaComCodigoPropriaEAAvaliacaoDoLivroCongelada() {
    var r = s.pedir("POST", ROTA, turma(" Águias  da CCA ", "emoji", "🦅")).corpo();
    assertThat(r.path("codigo").asString()).isEqualTo("T001");
    assertThat(r.path("nome").asString()).isEqualTo("Águias da CCA");
    assertThat(r.path("nivel").asString()).isEqualTo("B1");
    assertThat(r.path("vagas").asInt()).isEqualTo(10);
    assertThat(r.path("lotacao").asString()).isEqualTo("LIVRE");
    assertThat(r.path("semAvaliacao").asBoolean()).isFalse();
    assertThat(r.path("provas")).hasSize(8);
    assertThat(r.path("provas").get(7).asString()).isEqualTo("15-16");
    assertThat(r.path("livros").get(0).path("chave").asString()).isEqualTo("1");
    assertThat(s.get(ROTA + "/1").corpo()).isEqualTo(r);
    var resumo = s.get(ROTA).corpo().get(0);
    assertThat(resumo.has("movimentos")).isFalse();
    assertThat(resumo.path("horarios").get(0).path("inicio").asString()).isEqualTo("14:00");
    // Na ficha do professor também.
    assertThat(s.get("/api/professores/" + daniel).corpo().path("turmas").get(0).path("nome"))
        .hasToString("\"Águias da CCA\"");
  }

  @Test
  void recusaDadosSemSentido() {
    long coordenacao = ids.get(Cargo.COORDENACAO);
    for (var t :
        List.of(
            turma(" "),
            turma("X", "emoji", "oi"),
            turma("X", "capacidade", 0),
            turma("X", "capacidade", 101),
            turma("X", "horarios", List.of()),
            turma("X", "horarios", List.of(h(7, "10:00", "11:00"))),
            turma("X", "horarios", List.of(h(1, "10:00", "10:00"))),
            turma("X", "livroId", 9),
            turma("X", "livroId", 21),
            turma("X", "livroId", 999),
            turma("X", "professorId", coordenacao),
            turma("X", "ano", ANO - 1),
            turma("X", "ano", ANO + 1)))
      assertThat(falha(s.pedir("POST", ROTA, t))).as(t.toString()).isEqualTo("dados_invalidos");
    assertThat(falha(s.pedir("POST", ROTA, turma("X", "idioma", "Espanhol", "livroId", 9))))
        .isEqualTo("professor_idioma");
    var sobrepostos = List.of(h(1, "14:00", "15:00"), h(1, "14:30", "16:00"));
    assertThat(falha(s.pedir("POST", ROTA, turma("X", "horarios", sobrepostos))))
        .isEqualTo("horarios_sobrepostos");
    assertThat(contar("turma")).isZero();
  }

  @Test
  void aceitaUmEmojiSo() {
    for (String e : List.of("", "🦅", "🇧🇷", "👨‍👩‍👧", "⭐", "❤️", "1️⃣"))
      assertThat(Emoji.valido(e)).as(e).isTrue();
    for (String e : List.of("A", "7", "🦅🦅", "🦅a", "<b>"))
      assertThat(Emoji.valido(e)).as(e).isFalse();
  }

  @Test
  void emojiNaoRepeteEntreAsAtivas() {
    long coracao = criar(turma("Um", "emoji", "❤️"));
    Object[] outroDia = {"horarios", List.of(h(1, "17:00", "18:00"))};
    var repetida = turma("Dois", outroDia[0], outroDia[1], "emoji", "❤");
    var r = s.pedir("POST", ROTA, repetida);
    assertThat(falha(r)).isEqualTo("emoji_repetido");
    assertThat(r.corpo().path("dados").path("turma").asString()).isEqualTo("Um");
    // Guardar a própria turma com o emoji dela não é repetição, e sem emoji pode haver várias.
    assertThat(s.pedir("PUT", ROTA + "/" + coracao, turma("Um só", "emoji", "❤️")).status())
        .isEqualTo(200);
    criar(turma("Três", outroDia[0], outroDia[1]));
    criar(turma("Quatro", "horarios", List.of(h(1, "18:00", "19:00"))));
    dono.sql("UPDATE turma SET situacao = 'ENCERRADA' WHERE id = ?").param(coracao).update();
    criar(turma("Dois", "horarios", List.of(h(1, "19:00", "20:00")), "emoji", "❤"));
  }

  @Test
  void conflitosDoProfessorEExcecaoDaDirecao() {
    criar(turma("Um"));
    dono.sql("UPDATE colaborador SET disponibilidade = ?::jsonb WHERE id = ?")
        .params(
            "[{\"dia\":1,\"inicio\":\"13:00\",\"fim\":\"16:00\"},"
                + "{\"dia\":1,\"inicio\":\"16:00\",\"fim\":\"20:00\"}]",
            daniel)
        .update();
    assertThat(tentar("Dois", h(1, "15:00", "16:00"))).isEqualTo("PROFESSOR_OCUPADO");
    assertThat(tentar("Dois", h(1, "19:30", "20:30"))).isEqualTo("PROFESSOR_INDISPONIVEL");
    assertThat(tentar("Dois", h(2, "14:00", "15:00"))).isEqualTo("PROFESSOR_INDISPONIVEL");
    // Encostar não é conflito, e dois períodos seguidos cobrem a aula.
    assertThat(tentar("Dois", h(1, "15:30", "16:30"))).isEqualTo("aceitou");
    assertThat(falha(s.pedir("POST", ROTA, turma("DOIS", "professorId", outra))))
        .isEqualTo("turma_repetida");

    var com = turma("Exceção", "horarios", List.of(h(1, "15:00", "15:30")), "autorizar", true);
    assertThat(falha(s.pedir("POST", ROTA, com))).isEqualTo("sem_permissao");
    assertThat(contar("turma")).isEqualTo(2);
    var t = d.pedir("POST", ROTA, com).corpo();
    assertThat(t.path("movimentos")).hasSize(2);
    assertThat(t.path("movimentos").get(1).path("dados").path("conflito").asString())
        .isEqualTo("PROFESSOR_OCUPADO");
    // Editar outra coisa não pede a mesma autorização de novo.
    com.put("nome", "Renomeada");
    com.put("autorizar", false);
    assertThat(falha(s.pedir("PUT", ROTA + "/" + t.path("id").asLong(), com))).isEqualTo("aceitou");
  }

  private String tentar(String nome, Map<String, Object> horario) {
    return falha(s.pedir("POST", ROTA, turma(nome, "horarios", List.of(horario))));
  }

  @Test
  void feriasQueAindaVaoOcorrerImpedemEFaltaAvulsaNao() {
    ausencia("FERIAS", HOJE.minusDays(20), HOJE.minusDays(10));
    ausencia("FALTA", HOJE, HOJE);
    assertThat(tentar("A", h(1, "08:00", "09:00"))).isEqualTo("aceitou");
    ausencia("FERIAS", HOJE.plusDays(1), HOJE.plusDays(5));
    assertThat(tentar("B", h(2, "08:00", "09:00"))).isEqualTo("PROFESSOR_AUSENTE");
  }

  private void ausencia(String tipo, LocalDate inicio, LocalDate fim) {
    dono.sql(
            "INSERT INTO ausencia (colaborador_id, tipo, inicio, fim, justificada)"
                + " VALUES (?, ?, ?, ?, true)")
        .params(daniel, tipo, inicio, fim)
        .update();
  }

  @Test
  void soEntraQuemPodeEUmaTurmaPorIdioma() {
    long t = criar(turma("Um", "capacidade", 1));
    long u = criar(turma("Dois", "horarios", List.of(h(2, "14:00", "15:00"))));
    long ana = aluno("Ana", 1, 4);
    long beto = aluno("Beto", 1, 4);
    long outroLivro = aluno("Caio", 1, 3);
    assertThat(s.get(ROTA + "/" + t + "/candidatos").corpo()).hasSize(2);
    assertThat(falha(incluir(s, t, outroLivro, false))).isEqualTo("aluno_incompativel");
    var r = incluir(s, t, ana, false).corpo();
    assertThat(r.path("lotacao").asString()).isEqualTo("LOTADA");
    assertThat(r.path("alunoIds").get(0).asLong()).isEqualTo(ana);
    assertThat(falha(incluir(s, u, ana, false))).isEqualTo("aluno_incompativel");
    assertThat(falha(incluir(s, t, beto, false))).isEqualTo("TURMA_LOTADA");
    assertThat(falha(incluir(s, t, beto, true))).isEqualTo("sem_permissao");
    assertThat(falha(incluir(d, t, beto, true))).isEqualTo("aceitou");
    var ficha = s.get("/api/alunos/" + ana).corpo();
    assertThat(ficha.path("turmas").get(0).path("livro").asString()).isEqualTo("Interchange 3");
    assertThat(ficha.path("movimentos").toString()).contains("TURMA_ENTRADA");
  }

  @Test
  void alunoDeDoisIdiomasNaoTemAulasAoMesmoTempo() {
    dono.sql("UPDATE colaborador SET idiomas = '{Espanhol}' WHERE id = ?").param(outra).update();
    long ingles = criar(turma("Inglês"));
    var es = turma("México", "idioma", "Espanhol", "livroId", 9, "professorId", outra);
    long espanhol = criar(es);
    long ana = aluno("Ana", 1, 4);
    percurso(ana, 1, 2, 9);
    incluir(s, ingles, ana, false);
    assertThat(falha(incluir(s, espanhol, ana, false))).isEqualTo("ALUNO_OCUPADO");
    es.put("horarios", List.of(h(1, "10:00", "11:00")));
    s.pedir("PUT", ROTA + "/" + espanhol, es);
    assertThat(falha(incluir(s, espanhol, ana, false))).isEqualTo("aceitou");
    // Mudar o horário da turma também confere os alunos dela.
    es.put("horarios", List.of(h(1, "15:00", "16:00")));
    assertThat(falha(s.pedir("PUT", ROTA + "/" + espanhol, es))).isEqualTo("ALUNO_OCUPADO");

    // Interromper um idioma tira só da turma dele; trocar de livro exige sair antes.
    var teste =
        Map.of(
            "data",
            "2026-01-05",
            "nivel",
            "A2",
            "resultado",
            "x",
            "aplicadoPor",
            "y",
            "observacao",
            "");
    var troca = Map.of("idioma", "Inglês", "livroId", 2, "teste", teste);
    assertThat(falha(s.pedir("POST", "/api/alunos/" + ana + "/idiomas", troca)))
        .isEqualTo("aluno_em_turma");
    s.pedir("POST", "/api/alunos/" + ana + "/idiomas/interromper", Map.of("idioma", "Espanhol"));
    var turmas = s.get("/api/alunos/" + ana).corpo().path("turmas");
    assertThat(turmas.get(0).path("nome").asString()).isEqualTo("Inglês");
    assertThat(turmas.get(1).path("saida").asString()).isEqualTo("INTERRUPCAO");
    // Inativar tira das que restam.
    s.pedir("POST", "/api/alunos/" + ana + "/situacao", Map.of("situacao", "INATIVO"));
    assertThat(contar("vinculo WHERE fim IS NULL")).isZero();
  }

  @Test
  void transferenciaPreservaAPassagemAnterior() {
    long a = criar(turma("A"));
    long b = criar(turma("B", "horarios", List.of(h(2, "14:00", "15:00"))));
    long c = criar(turma("C", "livroId", 3, "horarios", List.of(h(3, "14:00", "15:00"))));
    long ana = aluno("Ana", 1, 4);
    incluir(s, a, ana, false);
    var desde = s.pedir("PUT", ROTA + "/" + a + "/alunos/" + ana, Map.of("desde", 3));
    assertThat(desde.corpo().path("movimentos").toString()).contains("5-6");
    for (int n : new int[] {0, 9})
      assertThat(s.pedir("PUT", ROTA + "/" + a + "/alunos/" + ana, Map.of("desde", n)).status())
          .isEqualTo(400);
    assertThat(falha(transferir(a, ana, c))).isEqualTo("aluno_incompativel");
    assertThat(falha(transferir(a, ana, a))).isEqualTo("nao_encontrado");
    assertThat(falha(transferir(a, ana, b))).isEqualTo("aceitou");
    var turmas = s.get("/api/alunos/" + ana).corpo().path("turmas");
    assertThat(turmas.get(0).path("id").asLong()).isEqualTo(b);
    assertThat(turmas.get(1).path("saida").asString()).isEqualTo("TRANSFERENCIA");
    assertThat(s.get(ROTA + "/" + b).corpo().path("alunos").get(0).path("desde").asInt())
        .isEqualTo(3);
    s.pedir("DELETE", ROTA + "/" + b + "/alunos/" + ana, null);
    assertThat(s.pedir("DELETE", ROTA + "/" + b + "/alunos/" + ana, null).status()).isEqualTo(404);
    assertThat(contar("vinculo")).isEqualTo(2);
  }

  private Resposta transferir(long de, long aluno, long para) {
    return s.pedir(
        "POST", ROTA + "/" + de + "/transferencias", Map.of("alunoId", aluno, "destinoId", para));
  }

  @Test
  void comAlunosNaoMudaDeLivroNemEncerra() {
    long t = criar(turma("Um"));
    assertThat(falha(s.pedir("PUT", ROTA + "/" + t, turma("Um", "livroId", 3))))
        .isEqualTo("aceitou");
    long ana = aluno("Ana", 1, 3);
    incluir(s, t, ana, false);
    assertThat(falha(s.pedir("PUT", ROTA + "/" + t, turma("Um")))).isEqualTo("turma_com_alunos");
    String encerrar = ROTA + "/" + t + "/encerrar";
    assertThat(falha(s.pedir("POST", encerrar, Map.of()))).isEqualTo("turma_tem_alunos");
    s.pedir("DELETE", ROTA + "/" + t + "/alunos/" + ana, null);
    assertThat(s.pedir("POST", encerrar, Map.of()).corpo().path("situacao").asString())
        .isEqualTo("ENCERRADA");
    assertThat(falha(incluir(s, t, ana, false))).isEqualTo("turma_encerrada");
    assertThat(falha(s.pedir("PUT", ROTA + "/" + t, turma("Um", "livroId", 3))))
        .isEqualTo("turma_encerrada");
    // O nome fica livre para outra.
    assertThat(falha(s.pedir("POST", ROTA, turma("um")))).isEqualTo("aceitou");
  }

  @Test
  void substitutoSoVeATurmaEOsAlunosDuranteOPeriodo() {
    var todoDia = List.of(1, 2, 3, 4, 5, 6).stream().map(x -> h(x, "12:00", "13:00")).toList();
    long t = criar(turma("Todo dia", "horarios", todoDia));
    long ana = aluno("Ana", 1, 4);
    dono.sql("UPDATE aluno SET cpf = '52998224725', observacao = 'Reservada'").update();
    incluir(s, t, ana, false);
    criar(turma("Da outra", "professorId", outra, "horarios", List.of(h(1, "12:30", "13:30"))));
    assertThat(falha(substituir(t, outra, HOJE, HOJE.plusDays(6)))).isEqualTo("PROFESSOR_OCUPADO");
    dono.sql("UPDATE turma SET horarios = ?::jsonb WHERE nome = 'Da outra'")
        .param("[{\"dia\":1,\"inicio\":\"08:00\",\"fim\":\"09:00\"}]")
        .update();
    assertThat(falha(substituir(t, daniel, HOJE, HOJE))).isEqualTo("dados_invalidos");
    Cliente o = como("outra");
    assertThat(o.get(ROTA + "/" + t).status()).isEqualTo(404);
    var r = substituir(t, outra, HOJE, HOJE.plusDays(6));
    assertThat(r.corpo().path("substituto").path("nome").asString()).isEqualTo("outra");
    assertThat(falha(substituir(t, outra, HOJE.plusDays(6), HOJE.plusDays(8))))
        .isEqualTo("substituicao_repetida");
    assertThat(o.get(ROTA).corpo()).hasSize(2);

    // A ficha do professor vem sem CPF nem observação administrativa.
    var ficha = o.get("/api/alunos/" + ana).corpo();
    assertThat(ficha.path("restrito").asBoolean()).isTrue();
    assertThat(ficha.path("nome").asString()).isEqualTo("Ana");
    assertThat(o.get("/api/alunos").corpo().toString() + ficha)
        .doesNotContain("52998224725", "Reservada");
    assertThat(
            o.pedir("POST", "/api/alunos/" + ana + "/anotacoes", Map.of("texto", "Foi bem"))
                .status())
        .isEqualTo(200);

    dono.sql("UPDATE substituicao SET inicio = ?, fim = ?")
        .params(HOJE.minusDays(9), HOJE.minusDays(1))
        .update();
    assertThat(o.get(ROTA + "/" + t).status()).isEqualTo(404);
    assertThat(o.get("/api/alunos/" + ana).status()).isEqualTo(404);
    assertThat(como(Cargo.PROFESSOR).get("/api/alunos").corpo()).hasSize(1);
  }

  private Resposta substituir(long turma, long professor, LocalDate inicio, LocalDate fim) {
    return s.pedir(
        "POST",
        ROTA + "/" + turma + "/substituicoes",
        Map.of(
            "substitutoId",
            professor,
            "inicio",
            inicio.toString(),
            "fim",
            fim.toString(),
            "motivo",
            "Consulta"));
  }

  @Test
  void substituicaoSemAulaRemocaoETrocaDeTitular() {
    long t = criar(turma("Um"));
    LocalDate domingo = HOJE.with(TemporalAdjusters.next(DayOfWeek.SUNDAY));
    assertThat(falha(substituir(t, outra, domingo, domingo))).isEqualTo("sem_aula_no_periodo");
    var r = substituir(t, outra, domingo, domingo.plusDays(1)).corpo();
    String rota = ROTA + "/" + t + "/substituicoes/";
    long id = r.path("substituicoes").get(0).path("id").asLong();
    assertThat(s.pedir("DELETE", rota + id, null).corpo().path("substituicoes")).isEmpty();
    assertThat(s.pedir("DELETE", rota + id, null).status()).isEqualTo(404);
    substituir(t, outra, domingo, domingo.plusDays(1));
    // Quem vira titular não substitui a si mesmo.
    var m = s.pedir("PUT", ROTA + "/" + t, turma("Um", "professorId", outra)).corpo();
    assertThat(m.path("professor").asString()).isEqualTo("outra");
    assertThat(m.path("substituicoes")).isEmpty();
    assertThat(contar("auditoria WHERE campos::text LIKE '%\"professor\"%'")).isEqualTo(1);
    assertThat(como(Cargo.PROFESSOR).get(ROTA).corpo()).isEmpty();
  }

  @Test
  void professorComTurmaNaoSaiNemDeixaOIdioma() {
    criar(turma("Um"));
    dono.sql("UPDATE colaborador SET endereco = ?::jsonb WHERE id = ?")
        .params(
            "{\"cep\":\"\",\"logradouro\":\"\",\"numero\":\"\",\"complemento\":\"\","
                + "\"bairro\":\"\",\"cidade\":\"\",\"uf\":\"\"}",
            daniel)
        .update();
    String rota = "/api/professores/" + daniel;
    var ficha = (tools.jackson.databind.node.ObjectNode) d.get(rota).corpo();
    var enviar = new HashMap<String, Object>();
    for (String c :
        List.of(
            "nome",
            "cpf",
            "nascimento",
            "telefone",
            "email",
            "endereco",
            "admissao",
            "desligamento",
            "ativo",
            "cargo",
            "setor",
            "formacao",
            "idiomas",
            "disponibilidade")) enviar.put(c, ficha.get(c));
    enviar.put("ativo", false);
    var r = d.pedir("PUT", rota, enviar);
    assertThat(r.codigo()).as(r.corpo().toString()).isEqualTo("professor_com_turmas");
    assertThat(r.corpo().path("dados").path("turmas").asString()).isEqualTo("Um");
    enviar.put("ativo", true);
    enviar.put("idiomas", List.of("Espanhol"));
    assertThat(d.pedir("PUT", rota, enviar).codigo()).isEqualTo("professor_com_turmas");

    // Sem ser titular, mas com substituição marcada: a aula ficaria sem ninguém.
    s.pedir("PUT", ROTA + "/1", turma("Um", "professorId", outra));
    substituir(1, daniel, HOJE, HOJE.plusDays(6));
    enviar.put("idiomas", List.of("Inglês"));
    enviar.put("ativo", false);
    r = d.pedir("PUT", rota, enviar);
    assertThat(r.codigo()).as(r.corpo().toString()).isEqualTo("professor_com_substituicoes");
    assertThat(r.corpo().path("dados").path("turmas").asString()).isEqualTo("Um");
    dono.sql("UPDATE substituicao SET inicio = ?, fim = ?")
        .params(HOJE.minusDays(9), HOJE.minusDays(1))
        .update();
    assertThat(d.pedir("PUT", rota, enviar).status()).isEqualTo(200);
  }

  @Test
  void livroEmUsoEPrimeiraAvaliacao() {
    long livro =
        dono.sql(
                "INSERT INTO livro (nome, colecao, idioma_id, publico)"
                    + " VALUES ('Novo', 'Novo', 1, 'GERAL') RETURNING id")
            .query(Long.class)
            .single();
    long t = criar(turma("Um", "livroId", livro));
    assertThat(s.get(ROTA + "/" + t).corpo().path("semAvaliacao").asBoolean()).isTrue();
    var avaliacao = new HashMap<String, Object>();
    avaliacao.put("unidades", 4);
    avaliacao.put("unidadesPorProva", 2);
    avaliacao.put("mediaMinima", 60);
    avaliacao.put("criterios", List.of(Map.of("nome", "Prova", "pontos", 100)));
    avaliacao.put("porProva", null);
    var e = new HashMap<String, Object>();
    e.put("nome", "Novo");
    e.put("colecao", "Novo");
    e.put("idioma", "Espanhol");
    e.put("nivel", null);
    e.put("publico", "GERAL");
    e.put("editora", "");
    e.put("descricao", "");
    e.put("paginas", null);
    e.put("proximoId", null);
    e.put("disponivel", true);
    e.put("avaliacao", avaliacao);
    e.put("ativar", true);
    assertThat(d.pedir("PUT", "/api/livros/" + livro, e).codigo()).isEqualTo("livro_em_uso");
    e.put("idioma", "Inglês");
    assertThat(d.pedir("PUT", "/api/livros/" + livro, e).status()).isEqualTo(200);
    assertThat(s.get(ROTA + "/" + t).corpo().path("provas")).hasSize(2);
    // Outra versão depois não muda a turma que já tem a dela.
    avaliacao.put("unidades", 8);
    d.pedir("PUT", "/api/livros/" + livro, e);
    assertThat(s.get(ROTA + "/" + t).corpo().path("provas")).hasSize(2);
  }

  @Test
  void quemSoConsultaNaoAltera() {
    long t = criar(turma("Um"));
    for (Cargo c : List.of(Cargo.COORDENACAO, Cargo.PROFESSOR)) {
      Cliente x = como(c);
      assertThat(x.get(ROTA + "/" + t).status()).isEqualTo(200);
      assertThat(x.pedir("POST", ROTA, turma("Dois")).status()).isEqualTo(403);
      assertThat(x.pedir("POST", ROTA + "/" + t + "/encerrar", Map.of()).status()).isEqualTo(403);
    }
  }

  @Test
  void aUltimaVagaVaiParaUmSo() throws Exception {
    long t = criar(turma("Um", "capacidade", 1));
    List<Callable<Integer>> juntos = new ArrayList<>();
    for (int i = 0; i < 4; i++) {
      long a = aluno("Aluno " + i, 1, 4);
      Cliente x = como(Cargo.SECRETARIA);
      juntos.add(() -> incluir(x, t, a, false).status());
    }
    try (var varios = Executors.newFixedThreadPool(4)) {
      var respostas = new ArrayList<Integer>();
      for (var f : varios.invokeAll(juntos)) respostas.add(f.get());
      assertThat(respostas).containsExactlyInAnyOrder(200, 409, 409, 409);
    }
  }

  @Test
  void livroAnteriorGuardaProfessorEEnderecoProprios() {
    long t = criar(turma("Um"));
    long ana = aluno("Ana", 1, 4);
    long beto = aluno("Beto", 1, 4);
    incluir(s, t, ana, false);
    incluir(s, t, beto, false);
    // Como fica depois do fechamento: Ana seguiu para o próximo livro e Beto saiu.
    dono.sql(
            """
            UPDATE turma_ciclo SET fim = inicio;
            INSERT INTO turma_ciclo (turma_id, ciclo, livro_id, professor_id, inicio)
              SELECT turma_id, 2, 5, %d, inicio FROM turma_ciclo;
            INSERT INTO vinculo_ciclo SELECT id, 2, 1 FROM vinculo WHERE aluno_id = %d;
            UPDATE vinculo SET fim = inicio, saida = 'REPROVACAO' WHERE aluno_id = %d;
            """
                .formatted(outra, ana, beto))
        .update();
    var livros = s.get(ROTA + "/" + t).corpo().path("livros");
    assertThat(livros).hasSize(2);
    assertThat(livros.get(0).path("chave").asString()).isEqualTo(t + "-1");
    assertThat(livros.get(1).path("chave").asString()).isEqualTo("" + t);
    var a = s.get("/api/alunos/" + ana).corpo().path("turmas").get(0);
    var b = s.get("/api/alunos/" + beto).corpo().path("turmas").get(0);
    assertThat(a.path("livro").asString()).isEqualTo("Passages 1");
    assertThat(a.path("professor").asString()).isEqualTo("outra");
    assertThat(b.path("livro").asString()).isEqualTo("Interchange 3");
    assertThat(b.path("professor").asString()).isEqualTo("professor");
    assertThat(b.path("chave").asString()).isEqualTo(t + "-1");
    // Trocar o titular de agora não muda quem deu o livro anterior.
    s.pedir("PUT", ROTA + "/" + t, turma("Um", "livroId", 5));
    assertThat(s.get("/api/alunos/" + ana).corpo().path("turmas").get(0).path("professor"))
        .hasToString("\"professor\"");
    assertThat(contar("turma_ciclo WHERE ciclo = 1 AND livro_id = 4")).isEqualTo(1);
  }
}
