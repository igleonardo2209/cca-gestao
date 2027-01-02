package br.com.cca.gestao.notificacoes;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.TimeUnit;
import java.util.function.BooleanSupplier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

class NotificacoesTest extends ComTurma {
  private static final String ROTA = "/api/notificacoes";
  private static final String AMANHA = HOJE.plusDays(1).toString();

  @Autowired private Avisos aviso;
  private long daniel;
  private long outra;
  private long turma;
  private long ana;
  private Cliente p;
  private Cliente c;
  private Cliente d;

  @BeforeEach
  void preparar() {
    daniel = ids.get(Cargo.PROFESSOR);
    outra = pessoa(Cargo.PROFESSOR, "outra");
    turma = turma("Um", daniel, "08:00", "09:00");
    // Aula também no domingo, para o teste valer em qualquer dia.
    dono.sql(
            "UPDATE turma SET horarios = horarios || "
                + "'[{\"dia\":7,\"inicio\":\"08:00\",\"fim\":\"09:00\"}]'::jsonb")
        .update();
    ana = aluno("Ana", turma);
    p = como(Cargo.PROFESSOR);
    c = como(Cargo.COORDENACAO);
    d = como(Cargo.DIRECAO);
  }

  private static List<JsonNode> itens(Cliente x, String texto) {
    return x.get(ROTA)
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

  private static long naoLidas(Cliente x) {
    return x.get(ROTA).corpo().path("naoLidas").asLong();
  }

  private static Resposta certo(Resposta r) {
    assertThat(r.status()).as(r.corpo().toString()).isEqualTo(200);
    return r;
  }

  /** Como se os dez minutos já tivessem passado. */
  private void passarOTempo() {
    dono.sql("UPDATE central_avisos SET conferida_em = conferida_em - interval '11 minutes'")
        .update();
  }

  private static Map<String, Object> plano() {
    return Map.of(
        "conteudo", "Unit 3", "objetivos", "", "atividades", "", "material", "", "vistos", 0);
  }

  // ── Na hora ──

  private static void esperar(BooleanSupplier vale) throws InterruptedException {
    for (int i = 0; i < 100 && !vale.getAsBoolean(); i++) Thread.sleep(50);
    assertThat(vale.getAsBoolean()).isTrue();
  }

  private static List<String> ligar(Cliente x) throws InterruptedException {
    List<String> linhas = new CopyOnWriteArrayList<>();
    x.ouvir(ROTA + "/ao-vivo", linhas);
    esperar(() -> linhas.contains(":ligado"));
    return linhas;
  }

  private static long mudancas(List<String> linhas) {
    return linhas.stream().filter("event:mudou"::equals).count();
  }

  private static Map<String, Object> comunicado() {
    return Map.of(
        "titulo",
        "Reunião",
        "conteudo",
        "x",
        "publicacao",
        HOJE.toString(),
        "prioridade",
        "NORMAL");
  }

  @Test
  void avisaNaHoraQuemRecebeESoDizQueMudou() throws Exception {
    List<String> professor = ligar(p);
    List<String> outraAba = ligar(p);
    List<String> autora = ligar(d);
    assertThat(d.pedir("POST", "/api/comunicados", comunicado()).status()).isLessThan(300);
    esperar(() -> mudancas(professor) == 1 && mudancas(outraAba) == 1);
    // O canal não leva o conteúdo.
    assertThat(String.join("", professor)).doesNotContain("Reunião");
    // O que foi recusado não grava nem avisa.
    assertThat(d.pedir("POST", "/api/comunicados", Map.of("titulo", "x")).status()).isEqualTo(400);
    Thread.sleep(300);
    assertThat(mudancas(professor)).isEqualTo(1);
    // O aviso com destinatário certo só mexe na tela de quem recebe.
    long antes = mudancas(autora);
    aviso.aEquipe(List.of(daniel), new Aviso(Aviso.Tipo.REGISTRO, "x", Map.of(), "/turmas"), null);
    esperar(() -> mudancas(professor) == 2);
    assertThat(mudancas(autora)).isEqualTo(antes);
  }

  @Test
  void canalExigeSessaoENaoServeATv() {
    assertThat(navegador().get(ROTA + "/ao-vivo").status()).isEqualTo(401);
    assertThat(como(Cargo.PAINEL).get(ROTA + "/ao-vivo").status()).isEqualTo(403);
  }

  @Test
  void muitasAbasDesligamAMaisAntiga() throws Exception {
    List<String> linhas = new CopyOnWriteArrayList<>();
    var primeira = p.ouvir(ROTA + "/ao-vivo", linhas);
    esperar(() -> linhas.contains(":ligado"));
    for (int i = 0; i < 8; i++) ligar(p);
    primeira.get(5, TimeUnit.SECONDS);
  }

  // ── A central ──

  @Test
  void naoRepeteACadaConsultaNemComDuasAbas() throws Exception {
    List<CompletableFuture<Resposta>> l = new ArrayList<>();
    for (int i = 0; i < 6; i++) l.add(CompletableFuture.supplyAsync(() -> p.get(ROTA)));
    for (var r : l) certo(r.get());
    // A aula de hoje e a de amanhã, ambas sem planejamento.
    assertThat(itens(p, "SEM_PLANO")).hasSize(2);
    var antes = p.get(ROTA).corpo();
    passarOTempo();
    assertThat(p.get(ROTA).corpo()).isEqualTo(antes);
  }

  @Test
  void marcaDesmarcaEMarcaTodasSemAlcancarAsDeOutraPessoa() {
    var antes = p.get(ROTA).corpo();
    long n = antes.path("naoLidas").asLong();
    String uma = ROTA + "/" + antes.path("itens").get(0).path("id").asLong();
    assertThat(n).isPositive();
    var r = certo(p.pedir("PUT", uma, Map.of("lida", true))).corpo();
    assertThat(r.path("naoLidas").asLong()).isEqualTo(n - 1);
    r = certo(p.pedir("PUT", uma, Map.of("lida", false))).corpo();
    assertThat(r.path("naoLidas").asLong()).isEqualTo(n);
    assertThat(c.pedir("PUT", uma, Map.of("lida", true)).status()).isEqualTo(404);
    assertThat(p.pedir("PUT", uma, Map.of()).status()).isEqualTo(400);
    c.pedir("POST", ROTA + "/lidas", null);
    assertThat(naoLidas(p)).isEqualTo(n);
    assertThat(certo(p.pedir("POST", ROTA + "/lidas", null)).corpo().path("naoLidas").asLong())
        .isZero();
    assertThat(navegador().get(ROTA).status()).isEqualTo(401);
  }

  @Test
  void respeitaOQueAPessoaDesligouMasComunicadoSempreAvisa() {
    String rota = ROTA + "/preferencias";
    certo(p.pedir("PUT", rota, Map.of("desligados", List.of("PLANEJAMENTO", "PLANEJAMENTO"))));
    assertThat(itens(p, "SEM_PLANO")).isEmpty();
    assertThat(p.get(ROTA).corpo().path("desligados").toString()).isEqualTo("[\"PLANEJAMENTO\"]");
    certo(p.pedir("PUT", "/api/turmas/" + turma + "/planos/" + HOJE, plano()));
    comentar(false);
    assertThat(itens(p, "PLANO_COMENTARIO")).isEmpty();
    for (String t : List.of("COMUNICADO", "SOLICITACAO", "X"))
      assertThat(p.pedir("PUT", rota, Map.of("desligados", List.of(t))).status())
          .as(t)
          .isEqualTo(400);
    certo(p.pedir("PUT", rota, Map.of("desligados", List.of())));
    // Volta na hora, sem esperar o intervalo.
    assertThat(itens(p, "SEM_PLANO")).hasSize(1);
  }

  @Test
  void quemPerdeuOAcessoEATvNaoRecebem() {
    dono.sql("UPDATE colaborador SET ativo = false WHERE id = ?").param(daniel).update();
    dono.sql("UPDATE turma_ciclo SET professor_id = ?").param(outra).update();
    ausencia();
    assertThat(
            contar(
                "notificacao n JOIN usuario u ON u.id = n.usuario_id WHERE u.colaborador_id = ?"
                    + " OR u.cargo = 'PAINEL'",
                daniel))
        .isZero();
    assertThat(como(Cargo.PAINEL).get(ROTA).corpo().path("itens")).isEmpty();
  }

  // ── Do dia ──

  @Test
  void avisaDoEventoNaVesperaEDeNovoSeMudarDeDia() {
    Map<String, Object> e = new HashMap<>();
    for (String campo : List.of("descricao", "horaInicio", "horaFim")) e.put(campo, "");
    e.putAll(
        Map.of("tipo", "OUTRO", "titulo", "Festa", "turmaIds", List.of(), "anexoIds", List.of()));
    e.putAll(Map.of("inicio", HOJE.plusDays(5).toString(), "fim", HOJE.plusDays(5).toString()));
    long id = certo(c.pedir("POST", "/api/eventos", e)).corpo().path("id").asLong();
    assertThat(itens(p, "EVENTO")).isEmpty();
    e.putAll(Map.of("inicio", AMANHA, "fim", AMANHA));
    certo(c.pedir("PUT", "/api/eventos/" + id, e));
    assertThat(unico(p, "EVENTO").path("rota").asString()).isEqualTo("/calendario/evento/" + id);
    e.putAll(
        Map.of(
            "inicio",
            HOJE.toString(),
            "fim",
            HOJE.toString(),
            "horaInicio",
            "10:00",
            "horaFim",
            "11:00"));
    certo(c.pedir("PUT", "/api/eventos/" + id, e));
    assertThat(unico(p, "EVENTO_HORA").path("dados").path("hora").asString()).isEqualTo("10:00");
    assertThat(itens(p, "EVENTO")).hasSize(1);
    certo(c.pedir("DELETE", "/api/eventos/" + id, null));
    assertThat(itens(p, "EVENTO")).isEmpty();
    assertThat(itens(p, "EVENTO_HORA")).isEmpty();
  }

  @Test
  void eventoDeOutraTurmaNaoAvisa() {
    long alheia = turma("Dois", outra, "10:00", "11:00");
    var e =
        Map.of(
            "tipo",
            "OUTRO",
            "titulo",
            "Prova",
            "descricao",
            "",
            "inicio",
            AMANHA,
            "fim",
            AMANHA,
            "horaInicio",
            "",
            "horaFim",
            "",
            "turmaIds",
            List.of(alheia));
    certo(c.pedir("POST", "/api/eventos", e));
    assertThat(itens(p, "EVENTO")).isEmpty();
    assertThat(itens(como("outra"), "EVENTO")).hasSize(1);
  }

  @Test
  void aulaSemPlanoDaBaixaSozinhaQuandoOProfessorPlaneja() {
    assertThat(itens(p, "SEM_PLANO")).allMatch(n -> !n.path("lida").asBoolean());
    certo(p.pedir("PUT", "/api/turmas/" + turma + "/planos/" + AMANHA, plano()));
    for (JsonNode n : itens(p, "SEM_PLANO"))
      assertThat(n.path("lida").asBoolean())
          .isEqualTo(n.path("dados").path("data").asString().equals(AMANHA));
    // Coordenação e direção acompanham pelo quadro de pendências.
    assertThat(itens(c, "SEM_PLANO")).isEmpty();
    assertThat(itens(d, "SEM_PLANO")).isEmpty();
    // A turma mudou de professor: não cobra mais do antigo.
    dono.sql("UPDATE turma_ciclo SET professor_id = ?").param(outra).update();
    passarOTempo();
    assertThat(itens(p, "SEM_PLANO")).hasSize(2).allMatch(n -> n.path("lida").asBoolean());
    assertThat(itens(como("outra"), "SEM_PLANO")).hasSize(1);
  }

  // ── De quem fez alguma coisa ──

  private void comentar(boolean pedeAjuste) {
    certo(
        c.pedir(
            "POST",
            "/api/turmas/" + turma + "/planos/" + HOJE + "/comentarios",
            Map.of("texto", "Veja isto", "pedeAjuste", pedeAjuste)));
  }

  @Test
  void comentarioNoPlanoAvisaOTitularEOSubstitutoDoDia() {
    dono.sql(
            "INSERT INTO substituicao (turma_id, substituto_id, titular_id, inicio, fim, motivo,"
                + " por) VALUES (?, ?, ?, ?, ?, 'Curso', 'x')")
        .params(turma, outra, daniel, HOJE, HOJE)
        .update();
    certo(p.pedir("PUT", "/api/turmas/" + turma + "/planos/" + HOJE, plano()));
    comentar(true);
    comentar(false);
    for (Cliente x : List.of(p, como("outra"))) {
      assertThat(unico(x, "PLANO_AJUSTE").path("rota").asString())
          .isEqualTo("/planejamento/" + turma + "/" + HOJE);
      unico(x, "PLANO_COMENTARIO");
    }
    assertThat(itens(c, "PLANO_AJUSTE")).isEmpty();
    // O que a pessoa escreveu não viaja no aviso.
    assertThat(contar("notificacao WHERE dados::text LIKE '%Veja%'")).isZero();
  }

  private String aulas() {
    return "/api/turmas/" + turma + "/aulas/" + HOJE;
  }

  private static Map<String, Object> marca(long aluno, String situacao, String texto) {
    return Map.of("alunoId", aluno, "situacao", situacao, "justificativa", texto);
  }

  private void chamada(String situacao, String texto) {
    Map<String, Object> a = new HashMap<>();
    for (String campo : List.of("conteudo", "atividades", "observacao", "tarefa")) a.put(campo, "");
    for (String campo : List.of("paginas", "tarefaPaginas", "tarefaUnidade")) a.put(campo, null);
    a.put("presencas", List.of(marca(ana, situacao, texto)));
    certo(p.pedir("POST", aulas(), a));
  }

  private long pedirCorrecao(String para) {
    var corpo = Map.of("presencas", List.of(marca(ana, para, "")), "motivo", "Errei");
    certo(p.pedir("POST", aulas() + "/correcoes", corpo));
    return dono.sql("SELECT max(id) FROM correcao").query(Long.class).single();
  }

  @Test
  void pedidoDeCorrecaoAvisaQuemAprovaEADecisaoAvisaOProfessor() {
    chamada("AUSENTE", "");
    long id = pedirCorrecao("PRESENTE");
    assertThat(itens(p, "CORRECAO_PEDIDA")).isEmpty();
    var pedido = unico(c, "CORRECAO_PEDIDA");
    assertThat(pedido.path("lida").asBoolean()).isFalse();
    assertThat(pedido.path("dados").path("nome").asString()).isEqualTo("professor");
    certo(d.pedir("POST", "/api/correcoes/" + id, Map.of("aprovar", true)));
    assertThat(unico(c, "CORRECAO_PEDIDA").path("lida").asBoolean()).isTrue();
    assertThat(unico(p, "CORRECAO_APROVADA").path("dados").path("turma").asString())
        .isEqualTo("Um");
    certo(d.pedir("POST", "/api/correcoes/" + pedirCorrecao("AUSENTE"), Map.of("aprovar", false)));
    unico(p, "CORRECAO_RECUSADA");
    // Quem aprova corrige direto, sem pedido.
    certo(
        c.pedir(
            "POST",
            aulas() + "/correcoes",
            Map.of("presencas", List.of(marca(ana, "AUSENTE", "")), "motivo", "x")));
    assertThat(itens(d, "CORRECAO_PEDIDA")).hasSize(2);
    // Aula excluída leva os pedidos junto.
    pedirCorrecao("PRESENTE");
    certo(c.pedir("DELETE", aulas(), null));
    assertThat(itens(d, "CORRECAO_PEDIDA")).allMatch(n -> n.path("lida").asBoolean());
  }

  private Map<String, Object> encontro(long professor, String inicio, String fim) {
    return new HashMap<>(
        Map.of("professorId", professor, "data", HOJE.toString(), "inicio", inicio, "fim", fim));
  }

  @Test
  void reposicaoAvisaSoOProfessorQueVaiDarESaiQuandoAcaba() {
    chamada("JUSTIFICADO", "Atestado");
    var r = encontro(outra, "15:00", "16:00");
    r.putAll(Map.of("alunoId", ana, "turmaId", turma, "dataFalta", HOJE.toString()));
    var m = certo(c.pedir("POST", "/api/reposicoes", r)).corpo().path("marcadas").get(0);
    String rota = "/api/reposicoes/" + m.path("id").asLong();
    Cliente o = como("outra");
    assertThat(unico(o, "REPOSICAO").path("dados").path("aluno").asString()).isEqualTo("Ana");
    assertThat(itens(p, "REPOSICAO")).isEmpty();
    // Remarcada: só o horário novo, só para o professor novo.
    certo(c.pedir("PUT", rota, encontro(daniel, "17:00", "18:00")));
    assertThat(itens(o, "REPOSICAO")).isEmpty();
    assertThat(unico(p, "REPOSICAO").path("dados").path("hora").asString()).isEqualTo("17:00");
    certo(p.pedir("PUT", rota + "/resultado", Map.of("veio", true, "feito", "Unit 3")));
    assertThat(itens(p, "REPOSICAO")).isEmpty();
  }

  @Test
  void substituicaoAvisaOsDoisEOCancelamentoTambem() {
    String rota = "/api/turmas/" + turma + "/substituicoes";
    var t =
        certo(
                d.pedir(
                    "POST",
                    rota,
                    Map.of(
                        "substitutoId",
                        outra,
                        "inicio",
                        HOJE.toString(),
                        "fim",
                        AMANHA,
                        "motivo",
                        "Curso")))
            .corpo();
    Cliente o = como("outra");
    assertThat(unico(p, "SUBSTITUIDO").path("dados").path("substituto").asString())
        .isEqualTo("outra");
    assertThat(unico(o, "SUBSTITUI").path("dados").path("ate").asString()).isEqualTo(AMANHA);
    long id = t.path("substituicoes").get(0).path("id").asLong();
    certo(d.pedir("DELETE", rota + "/" + id, null));
    unico(p, "SUBSTITUICAO_CANCELADA");
    unico(o, "SUBSTITUICAO_CANCELADA");
    // O motivo fica entre quem cuida das turmas.
    assertThat(contar("notificacao WHERE dados::text LIKE '%Curso%'")).isZero();
  }

  @Test
  void trocaDeTitularEDeHorarioAvisamQuemDaAula() {
    int ano = HOJE.getYear();
    Map<String, Object> t = new HashMap<>();
    t.putAll(
        Map.of("nome", "Nova", "emoji", "", "idioma", "Inglês", "livroId", 4, "capacidade", 9));
    t.putAll(
        Map.of(
            "professorId",
            daniel,
            "ano",
            ano,
            "horarios",
            List.of(Map.of("dia", 1, "inicio", "14:00", "fim", "15:00"))));
    long id = certo(d.pedir("POST", "/api/turmas", t)).corpo().path("id").asLong();
    assertThat(unico(p, "TITULAR_ENTROU").path("rota").asString()).isEqualTo("/turmas/" + id);
    t.put("horarios", List.of(Map.of("dia", 2, "inicio", "14:00", "fim", "15:00")));
    certo(d.pedir("PUT", "/api/turmas/" + id, t));
    unico(p, "HORARIO");
    t.put("professorId", outra);
    certo(d.pedir("PUT", "/api/turmas/" + id, t));
    var saiu = unico(p, "TITULAR_SAIU");
    assertThat(saiu.path("rota").isNull()).isTrue();
    assertThat(saiu.path("dados").path("professor").asString()).isEqualTo("outra");
    Cliente o = como("outra");
    unico(o, "TITULAR_ENTROU");
    assertThat(itens(o, "HORARIO")).isEmpty();
    assertThat(itens(d, "HORARIO")).isEmpty();
  }

  private void ausencia() {
    Map<String, Object> a = new HashMap<>();
    a.putAll(Map.of("tipo", "FALTA", "inicio", HOJE.toString(), "fim", HOJE.toString()));
    a.putAll(Map.of("motivo", "Cirurgia", "justificada", true));
    a.put("minutos", null);
    certo(c.pedir("POST", "/api/professores/" + daniel + "/ausencias", a));
  }

  @Test
  void ausenciaAvisaAGestaoSemDizerOMotivo() {
    ausencia();
    assertThat(unico(d, "AUSENCIA").path("dados").path("ausencia").asString()).isEqualTo("FALTA");
    assertThat(itens(c, "AUSENCIA")).isEmpty();
    assertThat(itens(p, "AUSENCIA")).isEmpty();
    assertThat(contar("notificacao WHERE dados::text LIKE '%Cirurgia%'")).isZero();
  }

  @Test
  void contaBloqueadaAvisaQuemDesbloqueiaESaiDaListaDepois() {
    for (int i = 0; i < 5; i++) navegador().entrar("professor@teste.local", "x");
    var n = unico(d, "CONTA_BLOQUEADA");
    assertThat(n.path("rota").asString()).isEqualTo("/usuarios/" + daniel);
    assertThat(n.path("dados").path("nome").asString()).isEqualTo("professor");
    assertThat(itens(d, "ALERTA_SEGURANCA")).isEmpty();
    assertThat(itens(c, "CONTA_BLOQUEADA")).isEmpty();
    certo(d.pedir("POST", "/api/usuarios/" + daniel + "/desbloqueio", "{}"));
    assertThat(unico(d, "CONTA_BLOQUEADA").path("lida").asBoolean()).isTrue();
  }

  @Test
  void insistirNoQueNaoPodeViraUmAvisoDeSeguranca() {
    for (int i = 0; i < 7; i++) p.get("/api/usuarios");
    assertThat(unico(d, "ALERTA_SEGURANCA").path("rota").asString()).isEqualTo("/seguranca");
    assertThat(itens(p, "ALERTA_SEGURANCA")).isEmpty();
  }

  @Test
  void mudarPermissoesAvisaAsOutrasPessoasDaDirecao() {
    pessoa(Cargo.DIRECAO, "socia");
    Cliente socia = como("socia");
    String rota = "/api/permissoes/SECRETARIA";
    var atual = d.get(rota).corpo();
    var antes = Map.of("alcance", "TODOS", "permissoes", atual.path("permissoes"));
    // Gravar sem mudar nada não avisa.
    certo(d.pedir("PUT", rota, antes));
    assertThat(itens(socia, "PERMISSOES")).isEmpty();
    try {
      certo(d.pedir("PUT", rota, Map.of("alcance", "TODOS", "permissoes", List.of("alunos:ver"))));
      assertThat(unico(socia, "PERMISSOES").path("dados").path("cargo").asString())
          .isEqualTo("SECRETARIA");
      assertThat(itens(d, "PERMISSOES")).isEmpty();
    } finally {
      certo(d.pedir("PUT", rota, antes));
    }
  }

  @Test
  void acaoQueFalhaNaoDeixaAviso() {
    var s =
        Map.of("substitutoId", daniel, "inicio", HOJE.toString(), "fim", AMANHA, "motivo", "Curso");
    assertThat(d.pedir("POST", "/api/turmas/" + turma + "/substituicoes", s).status())
        .isEqualTo(400);
    assertThat(contar("notificacao")).isZero();
    LocalDate longe = HOJE.minusYears(9);
    assertThat(p.pedir("PUT", "/api/turmas/" + turma + "/planos/" + longe, plano()).status())
        .isEqualTo(404);
    assertThat(contar("notificacao")).isZero();
  }
}
