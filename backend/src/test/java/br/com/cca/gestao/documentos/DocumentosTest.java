package br.com.cca.gestao.documentos;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.avaliacoes.ComNotas;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.concurrent.ConcurrentSkipListSet;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

class DocumentosTest extends ComNotas {
  private static final String ROTA = "/api/documentos";
  private static final String LOGO = "data:image/png;base64,iVBORw0KGgoAAA==";

  private Cliente s;

  @BeforeEach
  void entrarNaSecretaria() {
    s = como(Cargo.SECRETARIA);
  }

  private static Map<String, Object> pedido(long aluno, String tipo, Object... campos) {
    Map<String, Object> m = new HashMap<>(Map.of("alunoId", aluno, "tipo", tipo));
    for (int i = 0; i < campos.length; i += 2) m.put((String) campos[i], campos[i + 1]);
    return m;
  }

  private Resposta emitir(long aluno, String tipo, Object... campos) {
    return s.pedir("POST", ROTA, pedido(aluno, tipo, campos));
  }

  private JsonNode opcoes(long aluno) {
    return s.get(ROTA + "/opcoes/" + aluno).corpo();
  }

  @Test
  void soEntraQuemPodeEmitir() {
    for (Cliente x : List.of(p, c, como(Cargo.PAINEL))) {
      for (String u : List.of("", "/alunos", "/opcoes/" + ana, "/1"))
        assertThat(x.get(ROTA + u).status()).isEqualTo(403);
      for (String u : List.of("", "/previa"))
        assertThat(x.pedir("POST", ROTA + u, pedido(ana, "MATRICULA")).status()).isEqualTo(403);
    }
    assertThat(s.get(ROTA + "/999").status()).isEqualTo(404);
    assertThat(s.get(ROTA + "/opcoes/999").status()).isEqualTo(404);
    assertThat(emitir(999, "HISTORICO").status()).isEqualTo(404);
    assertThat(emitir(ana, "INVENTADO").codigo()).isEqualTo("dados_invalidos");
  }

  @Test
  void aPreviaNaoNumeraNemGuarda() {
    var r = s.pedir("POST", ROTA + "/previa", pedido(ana, "MATRICULA"));
    assertThat(r.status()).as(r.corpo().toString()).isEqualTo(200);
    assertThat(r.corpo().path("id").isNull()).isTrue();
    assertThat(r.corpo().path("numero").isNull()).isTrue();
    assertThat(r.corpo().path("cidade").asString()).isEqualTo("Planaltina");
    assertThat(r.corpo().path("aluno").path("nascimento").asString()).isEqualTo("1990-01-01");
    assertThat(contar("documento")).isZero();
    // Mostra o CPF: conta como consulta ao aluno.
    assertThat(contar("auditoria WHERE acao = 'CONSULTOU' AND pessoa_id = ?", ana)).isEqualTo(1);
  }

  @Test
  void numeraEmSequenciaERecomecaNoAnoSeguinte() {
    int ano = HOJE.getYear();
    assertThat(emitir(ana, "HISTORICO").corpo().path("numero").asString()).isEqualTo("0001/" + ano);
    assertThat(emitir(ana, "MATRICULA").corpo().path("numero").asString()).isEqualTo("0002/" + ano);
    dono.sql("UPDATE documento SET ano = ano - 1").update();
    assertThat(emitir(beto, "MATRICULA").corpo().path("numero").asString())
        .isEqualTo("0001/" + ano);
    var l = s.get(ROTA).corpo();
    assertThat(l).hasSize(3);
    assertThat(l.get(0).path("aluno").asString()).isEqualTo("Beto");
    assertThat(l.get(0).path("livro").isNull()).isTrue();
    assertThat(contar("movimento WHERE ficha = 'ALUNO' AND tipo = 'DOCUMENTO_HISTORICO'"))
        .isEqualTo(1);
    assertThat(contar("auditoria WHERE registro_tipo = 'documento' AND acao = 'CRIOU'"))
        .isEqualTo(3);
  }

  @Test
  void emissoesAoMesmoTempoNaoRepetemONumero() throws Exception {
    var numeros = new ConcurrentSkipListSet<String>();
    List<Thread> l = new ArrayList<>();
    for (int i = 0; i < 8; i++)
      l.add(
          new Thread(
              () -> numeros.add(emitir(ana, "MATRICULA").corpo().path("numero").asString())));
    l.forEach(Thread::start);
    for (Thread t : l) t.join();
    assertThat(numeros).hasSize(8);
    assertThat(numeros.last()).startsWith("0008/");
  }

  @Test
  void matriculaSoDeQuemEstaEmTurmaAtiva() {
    var t = emitir(ana, "MATRICULA").corpo().path("conteudo").path("turmas").get(0);
    assertThat(t.path("idioma").asString()).isEqualTo("Inglês");
    assertThat(t.path("livro").asString()).isEqualTo("Interchange 3");
    assertThat(t.path("horarios").asString())
        .startsWith("seg 00:00 às 23:59, ter")
        .endsWith("sáb 00:00 às 23:59");
    assertThat(t.path("desde").asString()).isEqualTo(HOJE.minusDays(30).toString());
    assertThat(opcoes(ana).path("matricula").asBoolean()).isTrue();
    dono.sql("UPDATE aluno SET situacao = 'INATIVO' WHERE id = ?").param(ana).update();
    assertThat(opcoes(ana).path("matricula").asBoolean()).isFalse();
    assertThat(opcoes(ana).path("aluno").path("ativo").asBoolean()).isFalse();
    assertThat(emitir(ana, "MATRICULA").codigo()).isEqualTo("documento_sem_turma");
    dono.sql("UPDATE turma SET situacao = 'ENCERRADA'").update();
    assertThat(emitir(beto, "MATRICULA").codigo()).isEqualTo("documento_sem_turma");
    var l = s.get(ROTA + "/alunos").corpo();
    assertThat(l.get(0).path("nome").asString()).isEqualTo("Ana");
    assertThat(l.get(0).path("ativo").asBoolean()).isFalse();
    assertThat(l.get(1).path("ativo").asBoolean()).isTrue();
  }

  @Test
  void frequenciaSomaSoOPeriodo() {
    presenca(turma, HOJE.minusDays(3), ana, "PRESENTE");
    presenca(turma, HOJE.minusDays(2), ana, "AUSENTE");
    presenca(turma, HOJE.minusDays(1), ana, "JUSTIFICADO");
    presenca(turma, HOJE.minusDays(20), ana, "AUSENTE");
    presenca(turma, HOJE.minusDays(3), beto, "AUSENTE");
    String de = HOJE.minusDays(5).toString();
    var l =
        emitir(ana, "FREQUENCIA", "de", de, "ate", HOJE.toString())
            .corpo()
            .path("conteudo")
            .path("idiomas");
    assertThat(l).hasSize(1);
    assertThat(l.get(0).path("idioma").asString()).isEqualTo("Inglês");
    assertThat(l.get(0).path("presencas").asInt()).isEqualTo(1);
    assertThat(l.get(0).path("faltas").asInt()).isEqualTo(1);
    assertThat(l.get(0).path("justificadas").asInt()).isEqualTo(1);
    assertThat(l.get(0).path("percentual").asInt()).isEqualTo(50);
    assertThat(l.get(0).has("alerta")).isFalse();
    // A falta reposta vira presença.
    dono.sql(
            """
            INSERT INTO reposicao (turma_id, data_falta, aluno_id, situacao, data, inicio, fim,
              professor_id, feito, por, em)
            VALUES (?, ?, ?, 'FEITA', ?, '08:00', '09:00', ?, '', 'x', now())
            """)
        .params(turma, HOJE.minusDays(1), ana, HOJE, daniel)
        .update();
    assertThat(
            emitir(ana, "FREQUENCIA", "de", de, "ate", HOJE.toString())
                .corpo()
                .path("conteudo")
                .path("idiomas")
                .get(0)
                .path("presencas")
                .asInt())
        .isEqualTo(2);
  }

  @Test
  void recusaPeriodoErradoOuSemAulas() {
    String hoje = HOJE.toString();
    for (String[] x :
        new String[][] {
          {hoje, HOJE.minusDays(1).toString()},
          {hoje, HOJE.plusDays(1).toString()},
          {"", ""},
          {null, null},
          {"ontem", hoje}
        })
      assertThat(emitir(ana, "FREQUENCIA", "de", x[0], "ate", x[1]).codigo())
          .isEqualTo("dados_invalidos");
    assertThat(emitir(ana, "FREQUENCIA", "de", "2001-01-01", "ate", "2001-02-01").codigo())
        .isEqualTo("documento_sem_aulas");
  }

  @Test
  void certificadoSoDeLivroAprovadoEPerdeAValidadeSeReabrir() {
    terminarOLivro();
    assertThat(opcoes(beto).path("concluidos")).isEmpty();
    var livro = opcoes(ana).path("concluidos").get(0);
    String chave = livro.path("chave").asString();
    var e = emitir(ana, "CONCLUSAO", "livro", chave);
    assertThat(e.status()).as(e.corpo().toString()).isEqualTo(200);
    assertThat(e.corpo().path("conteudo").path("livro").asString()).isEqualTo("Interchange 3");
    assertThat(e.corpo().path("conteudo").path("em").asString()).isEqualTo(HOJE.toString());
    assertThat(e.corpo().path("valido").asBoolean()).isTrue();
    for (String x : new String[] {chave, "9-9", "", null}) {
      assertThat(emitir(beto, "CONCLUSAO", "livro", x).codigo())
          .isEqualTo("documento_sem_conclusao");
    }
    assertThat(emitir(ana, "CONCLUSAO").codigo()).isEqualTo("documento_sem_conclusao");
    long id = e.corpo().path("id").asLong();
    var r =
        c.pedir(
            "POST",
            "/api/turmas/" + turma + "-1/fechamento/reabrir",
            Map.of("motivo", "Nota errada"));
    assertThat(r.status()).isEqualTo(200);
    assertThat(s.get(ROTA + "/" + id).corpo().path("valido").asBoolean()).isFalse();
    assertThat(s.get(ROTA).corpo().get(0).path("valido").asBoolean()).isFalse();
    assertThat(opcoes(ana).path("concluidos")).isEmpty();
    // Confirmado de novo com aprovação, volta a valer.
    fecharLivro(turma + "-1");
    assertThat(s.get(ROTA + "/" + id).corpo().path("valido").asBoolean()).isTrue();
  }

  private void contrato(String livro, int ano, int horas, String situacao) {
    dono.sql(
            """
            INSERT INTO contrato (ano_emissao, ordem, data, aluno_id, tipo, ano, idioma, livro,
              campanha, modelo, empresa, pessoa, condicoes, quadro, texto, situacao, assinado_em,
              emitido_por, por)
            VALUES (2000, (SELECT count(*) + 1 FROM contrato), ?, ?, 'MATRICULA', ?, 'Inglês', ?,
              '', 'x', '{}', '{}', jsonb_build_object('cargaHoraria', ?::int), '', '', ?, NULL,
              (SELECT min(id) FROM usuario), 'x')
            """)
        .params(HOJE, ana, ano, livro, horas, situacao)
        .update();
  }

  private JsonNode previa(String chave) {
    var r = s.pedir("POST", ROTA + "/previa", pedido(ana, "CONCLUSAO", "livro", chave));
    assertThat(r.status()).as(r.corpo().toString()).isEqualTo(200);
    return r.corpo().path("conteudo");
  }

  @Test
  void certificadoSaiPreenchidoComONivelEAsHorasDoContrato() {
    terminarOLivro();
    String chave = opcoes(ana).path("concluidos").get(0).path("chave").asString();
    var c1 = previa(chave);
    assertThat(c1.path("aluno").asString()).isEqualTo("Ana");
    assertThat(c1.path("nivel").asString()).isEqualTo("B1");
    assertThat(c1.path("nivelNome").asString()).isEqualTo("Intermediate");
    // Sem contrato no sistema, vale o modelo da coleção.
    assertThat(c1.path("horas").asInt()).isEqualTo(100);
    contrato("Interchange 3", HOJE.getYear(), 77, "CANCELADO");
    assertThat(previa(chave).path("horas").asInt()).isEqualTo(100);
    contrato("Outro livro", HOJE.getYear(), 90, "EMITIDO");
    assertThat(previa(chave).path("horas").asInt()).isEqualTo(90);
    contrato("Interchange 3", HOJE.getYear() - 1, 80, "EMITIDO");
    assertThat(previa(chave).path("horas").asInt()).isEqualTo(80);
    // Coleção sem modelo e aluno sem contrato: alguém precisa informar.
    dono.sql("UPDATE contrato SET situacao = 'CANCELADO'").update();
    dono.sql("UPDATE livro SET colecao = 'Nova' WHERE nome = 'Interchange 3'").update();
    assertThat(previa(chave).path("horas").isNull()).isTrue();
    assertThat(emitir(ana, "CONCLUSAO", "livro", chave).codigo()).isEqualTo("documento_sem_horas");
    assertThat(contar("documento")).isZero();
    dono.sql("UPDATE livro SET colecao = 'Interchange' WHERE nome = 'Interchange 3'").update();
  }

  @Test
  void soADirecaoCorrigeOCertificadoEFicaNaAuditoria() {
    terminarOLivro();
    String chave = opcoes(ana).path("concluidos").get(0).path("chave").asString();
    Map<String, Object> novo =
        new HashMap<>(
            Map.of(
                "aluno", " Ana Maria ",
                "livro", "Interchange 3B",
                "nivel", "B1.2",
                "nivelNome", "Intermediate",
                "horas", 50,
                "em", HOJE.minusDays(2).toString()));
    var pedido = pedido(ana, "CONCLUSAO", "livro", chave, "certificado", novo);
    for (String rota : List.of(ROTA, ROTA + "/previa"))
      assertThat(s.pedir("POST", rota, pedido).status()).isEqualTo(403);
    assertThat(contar("documento")).isZero();
    var e = d.pedir("POST", ROTA, pedido).corpo();
    var x = e.path("conteudo");
    assertThat(x.path("aluno").asString()).isEqualTo("Ana Maria");
    assertThat(x.path("livro").asString()).isEqualTo("Interchange 3B");
    assertThat(x.path("nivel").asString()).isEqualTo("B1.2");
    assertThat(x.path("horas").asInt()).isEqualTo(50);
    assertThat(x.path("em").asString()).isEqualTo(HOJE.minusDays(2).toString());
    // O livro cursado e a ficha do aluno não mudam, e o certificado continua ligado ao resultado.
    assertThat(e.path("aluno").path("nome").asString()).isEqualTo("Ana");
    assertThat(e.path("valido").asBoolean()).isTrue();
    assertThat(s.get(ROTA).corpo().get(0).path("livro").asString()).isEqualTo("Interchange 3");
    String campos =
        dono.sql("SELECT campos::text FROM auditoria WHERE registro_tipo = 'documento'")
            .query(String.class)
            .single();
    assertThat(campos).contains("cargaHoraria", "Interchange 3B").doesNotContain("nivelNome");
    novo.put("nivel", "");
    novo.put("nivelNome", " ");
    var sem = d.pedir("POST", ROTA + "/previa", pedido).corpo().path("conteudo");
    assertThat(sem.path("nivel").isNull()).isTrue();
    assertThat(sem.path("nivelNome").isNull()).isTrue();
    for (Object[] ruim :
        new Object[][] {
          {"aluno", " "},
          {"livro", ""},
          {"horas", 0},
          {"horas", 2001},
          {"horas", null},
          {"nivel", null},
          {"em", HOJE.plusDays(1).toString()},
          {"em", "ontem"}
        }) {
      Map<String, Object> errado = new HashMap<>(novo);
      errado.put((String) ruim[0], ruim[1]);
      assertThat(
              d.pedir("POST", ROTA, pedido(ana, "CONCLUSAO", "livro", chave, "certificado", errado))
                  .codigo())
          .as(ruim[0] + " " + ruim[1])
          .isEqualTo("dados_invalidos");
    }
    // Quem pede para apagar os dados some também do nome corrigido.
    dono.sql("UPDATE aluno SET anonimizado = true WHERE id = ?").param(ana).update();
    dono.sql("SELECT esquecer_pessoa('alunos', ?)").param(ana).query((r, n) -> 1).list();
    assertThat(contar("documento WHERE conteudo::text LIKE '%Ana Maria%'")).isZero();
    assertThat(contar("auditoria WHERE campos::text LIKE '%Ana Maria%'")).isZero();
  }

  @Test
  void historicoTrazTodosOsLivrosComOsBoletins() {
    terminarOLivro();
    var h = emitir(ana, "HISTORICO").corpo().path("conteudo");
    assertThat(h.path("livros")).hasSize(1);
    assertThat(h.path("livros").get(0).path("resultado").asString()).isEqualTo("APROVADO");
    assertThat(h.path("livros").get(0).path("media").asInt()).isEqualTo(80);
    assertThat(h.path("livros").get(0).path("semBoletim").asBoolean()).isFalse();
    assertThat(h.path("emCurso").get(0).path("livro").asString()).isEqualTo("Passages 1");
    var l = h.path("boletins");
    assertThat(l).hasSize(2);
    assertThat(l.get(0).path("livro").asString()).isEqualTo("Interchange 3");
    assertThat(l.get(1).path("livro").asString()).isEqualTo("Passages 1");
    // O mesmo que a tela mostra, sem o que é só da tela.
    var tela = (ObjectNode) c.get("/api/turmas/" + turma + "-1/boletins/" + ana).corpo();
    tela.put("podeObservar", false);
    tela.putNull("alteracoes");
    assertThat(l.get(0)).isEqualTo(tela);
    // O reprovado não seguiu: tem só o boletim do livro que fez.
    var b = emitir(beto, "HISTORICO").corpo().path("conteudo");
    assertThat(b.path("boletins")).hasSize(1);
    assertThat(b.path("livros").get(0).path("resultado").asString()).isEqualTo("REPROVADO");
  }

  @Test
  void quemTrocouDeTurmaTemUmBoletimSo() {
    long nova = turma("Dois", outra, "08:00", "09:00");
    lancar(p, turma, 1, ana, BOAS);
    for (String saida : List.of("TRANSFERENCIA", "RETIRADA")) {
      dono.sql("UPDATE vinculo SET fim = ?, saida = ? WHERE aluno_id = ? AND turma_id = ?")
          .params(HOJE.minusDays(2), saida, ana, turma)
          .update();
      if ("TRANSFERENCIA".equals(saida)) {
        entrar(ana, nova);
        dono.sql("UPDATE vinculo SET inicio = ? WHERE aluno_id = ? AND turma_id = ?")
            .params(HOJE.minusDays(1), ana, nova)
            .update();
      }
      var l = emitir(ana, "HISTORICO").corpo().path("conteudo").path("boletins");
      assertThat(l).as(saida).hasSize(1);
      assertThat(l.get(0).path("turma").asString()).isEqualTo("Dois");
      assertThat(l.get(0).path("media").isNull()).isFalse();
    }
  }

  @Test
  void aSegundaViaSaiIgualEUsaALogoAtual() {
    lancar(p, turma, 1, ana, BOAS);
    ObjectNode i = (ObjectNode) d.get("/api/configuracoes").corpo().path("instituicao");
    i.put("logo", LOGO).put("responsavel", "Maria").put("cargoResponsavel", "Direção");
    assertThat(d.pedir("PUT", "/api/configuracoes/instituicao", i).status()).isEqualTo(200);
    var e = emitir(ana, "HISTORICO").corpo();
    assertThat(e.path("escola").path("logo").asString()).isEqualTo(LOGO);
    assertThat(e.path("assinatura").path("nome").asString()).isEqualTo("Maria");
    assertThat(e.path("conteudo").path("boletins").get(0).path("escola").path("logo").asString())
        .isEqualTo(LOGO);
    assertThat(contar("documento WHERE papel::text || conteudo::text LIKE '%base64%'")).isZero();
    // Tudo muda depois da emissão, menos o documento.
    lancar(p, turma, 1, ana, "25");
    dono.sql("UPDATE aluno SET nome = 'Outro nome' WHERE id = ?").param(ana).update();
    i.put("nomeFantasia", "Outra escola").put("responsavel", "João");
    d.pedir("PUT", "/api/configuracoes/instituicao", i);
    String rota = ROTA + "/" + e.path("id").asLong();
    assertThat(s.get(rota).corpo()).isEqualTo(e);
    // Quem emitiu não gera outra consulta; outra pessoa, sim.
    String consultas = "auditoria WHERE acao = 'CONSULTOU' AND registro_tipo = 'documento'";
    assertThat(contar(consultas)).isZero();
    assertThat(d.get(rota).corpo()).isEqualTo(e);
    assertThat(contar(consultas)).isEqualTo(1);
    i.putNull("logo");
    d.pedir("PUT", "/api/configuracoes/instituicao", i);
    assertThat(s.get(rota).corpo().path("escola").path("logo").isNull()).isTrue();
  }

  @Test
  void oBoletimLevaOsDadosQueAEscolaEscolheu() {
    ObjectNode pagina = (ObjectNode) d.get("/api/configuracoes").corpo();
    ObjectNode i = (ObjectNode) pagina.path("instituicao");
    i.put("telefone", "61900000000").put("email", "a@b.co");
    d.pedir("PUT", "/api/configuracoes/instituicao", i);
    String rota = "/api/turmas/" + turma + "/boletins/" + ana;
    var l = p.get(rota).corpo().path("escola").path("linhas");
    assertThat(l).hasSize(1);
    assertThat(l.get(0).path("item").asString()).isEqualTo("contato");
    assertThat(l.get(0).path("valor").asString()).isEqualTo("(61) 90000-0000 · a@b.co");
    ObjectNode doc = (ObjectNode) pagina.path("documentos");
    doc.putArray("boletins").add("endereco").add("cnpj").add("responsavel");
    doc.put("rodape", " Fim ");
    d.pedir("PUT", "/api/configuracoes/documentos", doc);
    var papel = p.get(rota).corpo().path("escola");
    assertThat(papel.path("rodape").asString()).isEqualTo("Fim");
    // Na ordem do papel, e sem o que está em branco.
    assertThat(papel.path("linhas")).hasSize(2);
    assertThat(papel.path("linhas").get(0).path("valor").asString())
        .isEqualTo("27.044.500/0001-81");
    assertThat(papel.path("linhas").get(1).path("valor").asString())
        .isEqualTo("QD 01 MR 06 LOTE 29, SOBRELOJA · SETOR LESTE · Planaltina/GO");
  }

  @Test
  void oEmitidoNaoMudaNemSeApagaPelaAplicacao() {
    emitir(ana, "MATRICULA");
    for (String sql : List.of("DELETE FROM documento", "UPDATE documento SET por = 'x'"))
      assertThatThrownBy(() -> app.sql(sql).update()).hasMessageContaining("permission denied");
    // O histórico do aluno mostra a emissão; quem não emite não alcança o conteúdo.
    var tipos = new TreeSet<String>();
    for (JsonNode m : s.get("/api/alunos/" + ana).corpo().path("movimentos"))
      tipos.add(m.path("tipo").asString());
    assertThat(tipos).contains("DOCUMENTO_MATRICULA");
  }
}
