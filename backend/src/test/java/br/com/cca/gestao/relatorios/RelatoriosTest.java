package br.com.cca.gestao.relatorios;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.avaliacoes.ComNotas;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class RelatoriosTest extends ComNotas {
  private static final String ROTA = "/api/relatorios";
  private static final String DE = HOJE.minusDays(29).toString();
  private static final String ATE = HOJE.toString();

  private Cliente s;

  @BeforeEach
  void entrarNaSecretaria() {
    s = como(Cargo.SECRETARIA);
  }

  private static Resposta pedir(Cliente quem, String id, Object... filtros) {
    Map<String, Object> m = new HashMap<>();
    for (int i = 0; i < filtros.length; i += 2) m.put((String) filtros[i], filtros[i + 1]);
    return quem.pedir("POST", ROTA + "/" + id, m);
  }

  private JsonNode gerar(String id, Object... filtros) {
    Resposta r = pedir(d, id, filtros);
    assertThat(r.status()).as(id + " " + r.corpo()).isEqualTo(200);
    return r.corpo();
  }

  private JsonNode noPeriodo(String id, Object... filtros) {
    List<Object> l = new ArrayList<>(List.of("de", DE, "ate", ATE));
    l.addAll(List.of(filtros));
    return gerar(id, l.toArray());
  }

  private static List<String> coluna(JsonNode r, String id) {
    List<String> l = new ArrayList<>();
    for (JsonNode x : r.path("linhas")) {
      assertThat(x.has(id)).as(id).isTrue();
      l.add(x.path(id).isNull() ? null : x.path(id).asString());
    }
    return l;
  }

  private static JsonNode de(JsonNode r, String coluna, String valor) {
    for (JsonNode x : r.path("linhas")) if (valor.equals(x.path(coluna).asString(""))) return x;
    throw new AssertionError("sem " + valor + " em " + r);
  }

  private static JsonNode total(JsonNode r, String id) {
    for (JsonNode x : r.path("resumo"))
      if (x.path("id").asString().equals(id)) return x.path("valor");
    throw new AssertionError("sem o total " + id);
  }

  private void substituir(long substituto, LocalDate de, LocalDate ate) {
    dono.sql(
            "INSERT INTO substituicao (turma_id, substituto_id, titular_id, inicio, fim, motivo,"
                + " por) VALUES (?, ?, ?, ?, ?, 'consulta médica', 'x')")
        .params(turma, substituto, daniel, de, ate)
        .update();
  }

  private void aulas() {
    presenca(turma, HOJE.minusDays(4), ana, "PRESENTE");
    presenca(turma, HOJE.minusDays(4), beto, "AUSENTE");
    presenca(turma, HOJE.minusDays(3), ana, "PRESENTE");
    presenca(turma, HOJE.minusDays(3), beto, "PRESENTE");
    presenca(turma, HOJE.minusDays(2), ana, "JUSTIFICADO");
    presenca(turma, HOJE.minusDays(2), beto, "JUSTIFICADO");
    dono.sql(
            """
            INSERT INTO reposicao (turma_id, data_falta, aluno_id, situacao, data, inicio, fim,
              professor_id, feito, por, em)
            VALUES (?, ?, ?, 'FEITA', ?, '08:00', '09:00', ?, '', 'x', now())
            """)
        .params(turma, HOJE.minusDays(2), ana, HOJE, daniel)
        .update();
  }

  /** O arquivo sai das telas, e a mesma conferência é feita lá. */
  @Test
  void colunasTiposEPermissoesIguaisAosDasTelas() throws Exception {
    aulas();
    terminarOLivro();
    lancar(p, turma, 1, ana, "10");
    substituir(outra, HOJE, HOJE);
    dono.sql(
            "INSERT INTO ausencia (colaborador_id, tipo, inicio, fim, motivo, justificada)"
                + " VALUES (?, 'FALTA', ?, ?, 'gripe', true)")
        .params(daniel, HOJE, HOJE)
        .update();
    JsonNode telas =
        Cliente.JSON.readTree(
            Files.readString(Path.of("src/test/resources/relatorios-das-telas.json")));
    assertThat(telas).hasSize(16);
    for (JsonNode t : telas) {
      String id = t.path("id").asString();
      JsonNode r = gerar(id);
      assertThat(r.path("id").asString()).isEqualTo(id);
      assertThat(r.path("de").isNull()).as(id).isEqualTo(!t.path("periodo").asBoolean());
      for (String parte : List.of("colunas", "resumo")) {
        List<String> aqui = new ArrayList<>();
        r.path(parte)
            .forEach(c -> aqui.add(c.path("id").asString() + ":" + c.path("tipo").asString()));
        List<String> la = new ArrayList<>();
        t.path(parte).forEach(c -> la.add(c.asString()));
        assertThat(aqui).as(id + " " + parte).isEqualTo(la);
      }
      for (JsonNode l : r.path("linhas"))
        assertThat(l.propertyNames())
            .as(id)
            .containsExactlyInAnyOrderElementsOf(
                r.path("colunas").valueStream().map(c -> c.path("id").asString()).toList());
      assertThat(r.path("escola").path("nome").isMissingNode()).isFalse();
    }
  }

  @Test
  void soQuemVeRelatoriosEOModuloDeOrigem() {
    assertThat(p.get(ROTA).status()).isEqualTo(403);
    assertThat(pedir(p, "turmas").status()).isEqualTo(403);
    assertThat(pedir(s, "turmas").status()).isEqualTo(200);
    assertThat(coluna(noPeriodo("professores"), "sem_plano")).isNotEmpty();
    dono.sql(
            "UPDATE perfil SET permissoes = array_remove(permissoes, 'avaliacoes:ver')"
                + " WHERE cargo = 'COORDENACAO'")
        .update();
    try {
      Cliente semNotas = como(Cargo.COORDENACAO);
      for (String id : List.of("notas", "historico", "riscos", "desempenho", "aprovacao"))
        assertThat(pedir(semNotas, id).status()).as(id).isEqualTo(403);
      assertThat(pedir(semNotas, "faltas").status()).isEqualTo(200);
    } finally {
      dono.sql(
              "UPDATE perfil SET permissoes = array_append(permissoes, 'avaliacoes:ver')"
                  + " WHERE cargo = 'COORDENACAO'")
          .update();
    }
    assertThat(pedir(d, "nada").status()).isEqualTo(404);
    assertThat(pedir(d, "TURMAS").status()).isEqualTo(404);
  }

  @Test
  void geracaoFicaNaAuditoriaSemONomeProcurado() {
    gerar("alunos", "aluno", "Ana");
    gerar("alunos", "aluno", "Beto");
    var l =
        dono.sql(
                "SELECT acao, texto, rota, campos::text FROM auditoria WHERE modulo = 'relatorios'")
            .query()
            .listOfRows();
    assertThat(l).hasSize(1);
    assertThat(l.getFirst()).containsEntry("acao", "CONSULTOU").containsEntry("texto", "alunos");
    assertThat(l.toString()).doesNotContain("Ana");
  }

  @Test
  void recusaFiltrosSemSentido() {
    for (Object[] f :
        List.<Object[]>of(
            new Object[] {"de", ATE, "ate", DE},
            new Object[] {"de", "2026-13-01"},
            new Object[] {"ano", "abc"},
            new Object[] {"ano", "99999"},
            new Object[] {"turma", "1 OR 1=1"},
            new Object[] {"turma", "9".repeat(30)},
            new Object[] {"min", "1e999999999"},
            new Object[] {"min", "NaN"},
            new Object[] {"aluno", "a".repeat(200)},
            new Object[] {"outro", "x"})) {
      Resposta r = pedir(d, "faltas", f);
      assertThat(r.status()).as(f[0] + " " + f[1]).isEqualTo(400);
      assertThat(r.codigo()).isEqualTo("dados_invalidos");
    }
    // Sem nada digitado, ou só com espaços, é "todos".
    assertThat(gerar("alunos", "aluno", "  ", "turma", "").path("linhas")).hasSize(2);
  }

  @Test
  void periodoValeOAnoAtualEUmaDataSoCompletaOAnoDela() {
    int ano = HOJE.getYear();
    JsonNode r = gerar("faltas");
    assertThat(r.path("de").asString()).isEqualTo(ano + "-01-01");
    assertThat(r.path("ate").asString()).isEqualTo(ano + "-12-31");
    assertThat(gerar("faltas", "ano", 2024).path("ate").asString()).isEqualTo("2024-12-31");
    r = gerar("faltas", "de", "2024-03-01", "ano", "2020");
    assertThat(r.path("de").asString()).isEqualTo("2024-03-01");
    assertThat(r.path("ate").asString()).isEqualTo("2024-12-31");
    assertThat(gerar("faltas", "ate", "2024-03-01").path("de").asString()).isEqualTo("2024-01-01");
  }

  @Test
  void alunosPorIdiomaTurmaENome() {
    long livre =
        dono.sql(
                """
                INSERT INTO aluno (codigo, nome, nome_busca, nascimento, endereco, entrada,
                  situacao, exige_nivelamento)
                SELECT 'X9', 'Álvaro Anastácio', 'alvaro anastacio', nascimento, endereco, entrada,
                  'INATIVO', false FROM aluno WHERE id = ? RETURNING id
                """)
            .param(ana)
            .query(Long.class)
            .single();
    JsonNode r = gerar("alunos");
    assertThat(coluna(r, "aluno")).containsExactly("Ana", "Beto", "Álvaro Anastácio");
    assertThat(total(r, "alunos").asInt()).isEqualTo(3);
    assertThat(de(r, "aluno", "Ana").path("turma").asString()).isEqualTo("Um");
    assertThat(de(r, "aluno", "Ana").path("livro").asString()).isEqualTo("Interchange 3");
    assertThat(coluna(r, "turma")).containsExactly("Um", "Um", null);
    // Pelo começo do nome, sem acento; o sobrenome não conta.
    assertThat(coluna(gerar("alunos", "aluno", "ALVARO"), "aluno"))
        .containsExactly("Álvaro Anastácio");
    assertThat(coluna(gerar("alunos", "aluno", "an"), "aluno")).containsExactly("Ana");
    assertThat(coluna(gerar("alunos", "aluno", "x9"), "aluno")).containsExactly("Álvaro Anastácio");
    assertThat(coluna(gerar("alunos", "turma", turma), "aluno")).containsExactly("Ana", "Beto");
    assertThat(coluna(gerar("alunos", "idioma", "Inglês"), "aluno")).containsExactly("Ana", "Beto");
    assertThat(gerar("alunos", "idioma", "Espanhol").path("linhas")).isEmpty();
    assertThat(coluna(gerar("alunos", "situacao", "alunos.INATIVO"), "aluno"))
        .containsExactly("Álvaro Anastácio");
    assertThat(livre).isPositive();
  }

  @Test
  void frequenciaIgualADaTela() {
    aulas();
    JsonNode tela = d.get("/api/frequencia?de=" + DE + "&ate=" + ATE).corpo();
    JsonNode r = noPeriodo("frequencia_alunos");
    assertThat(r.path("linhas")).hasSize(2);
    for (JsonNode a : tela.path("alunos")) {
      JsonNode l = de(r, "codigo", a.path("codigo").asString());
      for (String campo : List.of("presencas", "faltas", "justificadas"))
        assertThat(l.path(campo).asInt()).as(campo).isEqualTo(a.path(campo).asInt());
      assertThat(l.path("frequencia").asDouble()).isEqualTo(a.path("percentual").asDouble());
      assertThat(!l.path("alerta").isNull()).isEqualTo(a.path("alerta").asBoolean());
    }
    // A falta reposta da Ana virou presença.
    assertThat(de(r, "aluno", "Ana").path("presencas").asInt()).isEqualTo(3);
    assertThat(coluna(noPeriodo("frequencia_alunos", "situacao", "frequencia.baixa"), "aluno"))
        .containsExactly("Beto");
    assertThat(coluna(noPeriodo("frequencia_alunos", "min", "90"), "aluno")).containsExactly("Ana");
    JsonNode t = noPeriodo("frequencia_turmas");
    assertThat(t.path("linhas")).hasSize(1);
    assertThat(t.path("linhas").get(0).path("aulas").asInt()).isEqualTo(3);
    assertThat(t.path("linhas").get(0).path("frequencia").asDouble()).isEqualTo(80);
    JsonNode f = noPeriodo("faltas");
    assertThat(total(f, "faltas").asInt()).isEqualTo(total(t, "faltas").asInt()).isEqualTo(1);
    assertThat(total(f, "justificadas").asInt()).isEqualTo(total(t, "justificadas").asInt());
    assertThat(total(f, "repostas").asInt()).isEqualTo(1);
    assertThat(coluna(f, "situacao"))
        .containsExactly("presenca.REPOSTA", "presenca.JUSTIFICADO", "presenca.AUSENTE");
    assertThat(coluna(f, "justificativa")).containsExactly("x", "x", null);
    assertThat(noPeriodo("faltas", "situacao", "presenca.REPOSTA").path("linhas")).hasSize(1);
    // Fora do período, nada.
    assertThat(gerar("faltas", "ano", "2020").path("linhas")).isEmpty();
  }

  @Test
  void quemTrocouDeTurmaApareceUmaVezNaUltima() {
    aulas();
    long nova = turma("Dois", outra, "00:00", "23:59");
    dono.sql("UPDATE vinculo SET fim = ?, saida = 'TRANSFERENCIA' WHERE aluno_id = ?")
        .params(HOJE.minusDays(1), ana)
        .update();
    dono.sql("INSERT INTO vinculo (turma_id, aluno_id, idioma_id, inicio) VALUES (?, ?, 1, ?)")
        .params(nova, ana, HOJE.minusDays(1))
        .update();
    dono.sql("INSERT INTO vinculo_ciclo SELECT max(id), 1, 1 FROM vinculo").update();
    JsonNode l = de(noPeriodo("frequencia_alunos"), "aluno", "Ana");
    assertThat(l.path("turma").asString()).isEqualTo("Dois");
    assertThat(l.path("presencas").asInt()).isEqualTo(3);
    assertThat(noPeriodo("frequencia_alunos").path("linhas")).hasSize(2);
    JsonNode h = gerar("historico", "aluno", "ana");
    assertThat(coluna(h, "turma")).containsExactly("Um", "Dois");
    assertThat(coluna(h, "situacao")).containsExactly("saidas.TRANSFERENCIA", "alunos.EM_CURSO");
    assertThat(total(h, "alunos").asInt()).isEqualTo(1);
  }

  @Test
  void notasRecuperacoesEMedias() {
    completar(p, turma, ana, BOAS);
    lancar(p, turma, 1, beto, RUINS);
    JsonNode av = p.get(prova(turma, 1)).corpo();
    long escrita = av.path("avaliacoes").get(0).path("id").asLong();
    JsonNode r = gerar("recuperacoes");
    assertThat(coluna(r, "aluno")).containsExactly("Beto");
    assertThat(coluna(r, "situacao")).containsExactly("notas.RECUPERACAO");
    assertThat(coluna(r, "recuperacoes")).containsExactly("0");
    assertThat(r.path("linhas").get(0).path("abaixo").asString())
        .isEqualTo(av.path("criterios").get(0).path("nome").asString());
    dono.sql(
            "INSERT INTO nota (avaliacao_id, aluno_id, tentativa, valor, data) VALUES (?,?,1,18,?)")
        .params(escrita, beto, HOJE)
        .update();
    r = gerar("recuperacoes");
    assertThat(coluna(r, "situacao")).containsExactly("notas.ATINGIU");
    assertThat(total(r, "recuperacoes").asInt()).isEqualTo(1);
    assertThat(total(r, "em_recuperacao").asInt()).isZero();

    JsonNode n = noPeriodo("notas", "aluno", "Beto");
    assertThat(n.path("linhas")).hasSize(5);
    JsonNode l = de(n, "recuperacoes", "1");
    assertThat(l.path("original").asDouble()).isEqualTo(10);
    assertThat(l.path("nota").asDouble()).isEqualTo(18);
    assertThat(l.path("maximo").asDouble()).isEqualTo(25);
    assertThat(l.path("aproveitamento").asDouble()).isCloseTo(72, within(1e-9));
    assertThat(l.path("professor").asString()).isEqualTo("professor");
    assertThat(coluna(noPeriodo("notas", "aluno", "Ana"), "unidades"))
        .startsWith("1-2", "1-2")
        .endsWith("15-16");
    assertThat(coluna(noPeriodo("notas", "aluno", "Ana"), "unidades").indexOf("3-4"))
        .isLessThan(coluna(noPeriodo("notas", "aluno", "Ana"), "unidades").indexOf("11-12"));

    // As médias são as da tela de notas.
    JsonNode tela = p.get("/api/turmas/" + turma + "/notas").corpo();
    JsonNode m = gerar("medias_alunos");
    for (JsonNode a : tela.path("alunos")) {
      JsonNode x = de(m, "aluno", a.path("nome").asString());
      assertThat(x.path("media")).isEqualTo(a.path("media"));
      assertThat(x.path("situacao").asString()).isEqualTo("notas." + a.path("situacao").asString());
    }
    assertThat(de(m, "aluno", "Ana").path("provas").asInt()).isEqualTo(8);
    assertThat(de(m, "aluno", "Beto").path("provas").asInt()).isEqualTo(1);
    JsonNode t = gerar("medias_turmas").path("linhas").get(0);
    assertThat(t.path("menor").asDouble()).isEqualTo(78);
    assertThat(t.path("maior").asDouble()).isEqualTo(80);
    assertThat(t.path("media").asDouble()).isEqualTo(79);
    assertThat(t.path("com_media").asInt()).isEqualTo(2);
    assertThat(coluna(gerar("medias_alunos", "min", "78.01"), "aluno")).containsExactly("Ana");
    assertThat(coluna(gerar("medias_alunos", "max", "78"), "aluno")).containsExactly("Beto");
  }

  @Test
  void quemNaoTemNotaFicaForaDaFaixa() {
    assertThat(gerar("medias_alunos").path("linhas")).hasSize(2);
    assertThat(coluna(gerar("medias_alunos"), "situacao")).containsOnly("notas.SEM_NOTAS");
    assertThat(gerar("medias_alunos", "max", "100").path("linhas")).isEmpty();
    assertThat(gerar("medias_turmas").path("linhas").get(0).path("media").isNull()).isTrue();
    assertThat(gerar("notas").path("linhas")).isEmpty();
    assertThat(total(gerar("notas"), "aproveitamento").isNull()).isTrue();
  }

  @Test
  void livroFechadoContaNaAprovacaoNoHistoricoENoDesempenho() {
    aulas();
    terminarOLivro();
    JsonNode r = gerar("aprovacao");
    assertThat(coluna(r, "aluno")).containsExactly("Ana", "Beto");
    assertThat(coluna(r, "situacao"))
        .containsExactly("fechamento.APROVADO", "fechamento.REPROVADO");
    assertThat(total(r, "aprovacao").asDouble()).isEqualTo(50);
    assertThat(coluna(gerar("aprovacao", "situacao", "fechamento.REPROVADO"), "aluno"))
        .containsExactly("Beto");
    assertThat(gerar("aprovacao", "ano", HOJE.getYear() - 3).path("linhas")).isEmpty();
    JsonNode h = gerar("historico");
    assertThat(de(h, "aluno", "Ana").path("situacao").asString()).isEqualTo("fechamento.APROVADO");
    assertThat(de(h, "aluno", "Ana").path("frequencia").asDouble()).isEqualTo(100);
    assertThat(de(h, "aluno", "Beto").path("situacao").asString())
        .isEqualTo("fechamento.REPROVADO");
    JsonNode x = gerar("desempenho");
    assertThat(coluna(x, "professor")).containsExactly("professor");
    assertThat(x.path("linhas").get(0).path("aprovados").asInt()).isEqualTo(1);
    assertThat(x.path("linhas").get(0).path("reprovados").asInt()).isEqualTo(1);
    assertThat(gerar("desempenho", "professor", outra).path("linhas")).isEmpty();
  }

  @Test
  void riscosComOsMotivosDaTela() {
    lancar(p, turma, 1, ana, "10", "25", "20", "15", "15");
    JsonNode r = gerar("riscos");
    assertThat(coluna(r, "aluno")).containsExactly("Ana", "Beto");
    assertThat(coluna(r, "motivos")).containsExactly("riscos.REPROVACAO", "riscos.PENDENTES");
    presenca(turma, HOJE, beto, "AUSENTE");
    r = gerar("riscos");
    assertThat(coluna(r, "motivos"))
        .containsExactly("riscos.REPROVACAO", "riscos.FREQUENCIA|riscos.PENDENTES");
    assertThat(de(r, "aluno", "Beto").path("frequencia").asDouble()).isZero();
    assertThat(coluna(gerar("riscos", "situacao", "riscos.PENDENTES"), "aluno"))
        .containsExactly("Beto");
    assertThat(gerar("riscos", "professor", outra).path("linhas")).isEmpty();
  }

  @Test
  void ocupacaoDasTurmas() {
    long vazia = turma("Dois", outra, "00:00", "23:59");
    dono.sql("UPDATE turma SET situacao = 'ENCERRADA' WHERE id = ?").param(vazia).update();
    JsonNode r = gerar("turmas");
    assertThat(coluna(r, "turma")).containsExactly("Dois", "Um");
    assertThat(coluna(r, "situacao")).containsExactly("turmas.encerrada", "turmas.LIVRE");
    assertThat(coluna(r, "vagas")).containsExactly(null, "8");
    assertThat(total(r, "turmas_ativas").asInt()).isEqualTo(1);
    assertThat(total(r, "ocupacao").asDouble()).isEqualTo(20);
  }

  @Test
  void aulaDoSubstitutoContaParaQuemDeuAAula() {
    aulas();
    substituir(outra, HOJE.minusDays(3), HOJE.minusDays(3));
    JsonNode r = noPeriodo("professores");
    JsonNode titular = de(r, "professor", "professor");
    JsonNode substituto = de(r, "professor", "outra");
    assertThat(titular.path("registradas").asInt()).isEqualTo(2);
    assertThat(titular.path("turmas").asInt()).isEqualTo(1);
    assertThat(titular.path("alunos").asInt()).isEqualTo(2);
    assertThat(substituto.path("registradas").asInt()).isEqualTo(1);
    assertThat(substituto.path("substituicoes").asInt()).isEqualTo(1);
    assertThat(substituto.path("frequencia").asDouble()).isEqualTo(100);
    assertThat(coluna(noPeriodo("faltas", "situacao", "presenca.AUSENTE"), "professor"))
        .containsExactly("professor");
    JsonNode x = noPeriodo("substituicoes", "professor", outra);
    assertThat(coluna(x, "substituto")).containsExactly("outra");
    assertThat(coluna(x, "titular")).containsExactly("professor");
    assertThat(coluna(x, "aulas")).containsExactly("1");
    assertThat(x.toString()).doesNotContain("consulta médica");
    assertThat(noPeriodo("substituicoes", "professor", daniel).path("linhas")).hasSize(1);
    assertThat(noPeriodo("substituicoes", "professor", ids.get(Cargo.DIRECAO)).path("linhas"))
        .isEmpty();
  }

  @Test
  void aulaPassadaSemChamadaApareceAteAlguemRegistrar() {
    LocalDate dia = HOJE.minusDays(1);
    while (dia.getDayOfWeek().getValue() == 7) dia = dia.minusDays(1);
    Object[] soODia = {"de", dia.toString(), "ate", dia.toString()};
    JsonNode r = gerar("professores", soODia);
    assertThat(de(r, "professor", "professor").path("sem_chamada").asInt()).isEqualTo(1);
    presenca(turma, dia, ana, "PRESENTE");
    assertThat(total(gerar("professores", soODia), "sem_chamada").asInt()).isZero();
    // Hoje e adiante ainda não faltam.
    assertThat(
            total(
                    gerar("professores", "de", ATE, "ate", HOJE.plusDays(9).toString()),
                    "sem_chamada")
                .asInt())
        .isZero();
    // Os próximos dias sem plano, por professor.
    int faltam = 0;
    for (JsonNode f : d.get("/api/planejamento/pendencias").corpo().path("faltam"))
      faltam += f.path("datas").size();
    assertThat(faltam).isPositive();
    assertThat(de(r, "professor", "professor").path("sem_plano").asInt()).isEqualTo(faltam);
  }

  @Test
  void ausenciasSemOMotivo() {
    dono.sql(
            """
            INSERT INTO ausencia (colaborador_id, tipo, inicio, fim, minutos, motivo, justificada)
            VALUES (?, 'FALTA', ?, ?, NULL, 'cirurgia', true), (?, 'ATRASO', ?, ?, 15, '', false)
            """)
        .params(daniel, HOJE.minusDays(9), HOJE.minusDays(8), outra, HOJE, HOJE)
        .update();
    JsonNode r = noPeriodo("ausencias");
    assertThat(coluna(r, "tipo")).containsExactly("ausencias.ATRASO", "ausencias.FALTA");
    assertThat(coluna(r, "justificada")).containsExactly("relatorios.nao", "relatorios.sim");
    assertThat(coluna(r, "minutos")).containsExactly("15", null);
    assertThat(r.toString()).doesNotContain("cirurgia");
    assertThat(total(r, "atrasos").asInt()).isEqualTo(1);
    assertThat(coluna(noPeriodo("ausencias", "professor", daniel), "codigo")).hasSize(1);
    assertThat(de(noPeriodo("professores"), "professor", "outra").path("atrasos").asInt())
        .isEqualTo(1);
  }

  @Test
  void opcoesDosFiltros() {
    JsonNode o = s.get(ROTA).corpo();
    assertThat(o.path("anos").get(0).asInt()).isEqualTo(HOJE.getYear() + 1);
    assertThat(o.path("idiomas").get(0).asString()).isEqualTo("Inglês");
    assertThat(o.path("turmas").get(0).path("nome").asString()).isEqualTo("Um");
    assertThat(o.path("livros").size()).isEqualTo(22);
    assertThat(o.path("professores").valueStream().map(x -> x.path("nome").asString()))
        .contains("professor", "outra")
        .doesNotContain("secretaria");
    assertThat(o.path("niveis").size()).isPositive();
  }
}
