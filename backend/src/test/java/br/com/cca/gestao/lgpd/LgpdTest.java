package br.com.cca.gestao.lgpd;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.avaliacoes.ComNotas;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.valor.Endereco;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class LgpdTest extends ComNotas {
  private static final String ROTA = "/api/lgpd";

  private static Map<String, Object> pedido(String tipo, String dono, long id) {
    return Map.of(
        "tipo",
        tipo,
        "titular",
        Map.of("tipo", dono, "id", id),
        "solicitante",
        "Mãe do aluno",
        "detalhe",
        "detalhe-do-pedido");
  }

  private String anonimizar(String tipo, long id, String senha, String palavra) {
    return codigo(
        d.pedir(
            "POST",
            ROTA + "/anonimizacao",
            Map.of("tipo", tipo, "id", id, "senha", senha, "palavra", palavra)));
  }

  private String anonimizar(String tipo, long id) {
    return anonimizar(tipo, id, SENHA, "ANONIMIZAR");
  }

  private long responsavel(String nome, long... alunos) {
    long id =
        dono.sql(
                """
                INSERT INTO responsavel (nome, telefone, email, endereco)
                SELECT ?, '11912345678', 'familia@exemplo.test', endereco FROM aluno LIMIT 1
                RETURNING id
                """)
            .param(nome)
            .query(Long.class)
            .single();
    for (long a : alunos)
      dono.sql(
              """
              INSERT INTO aluno_responsavel VALUES
                (?, (SELECT count(*) FROM aluno_responsavel WHERE aluno_id = ?), ?, 'MAE',
                  NOT EXISTS (SELECT 1 FROM aluno_responsavel WHERE aluno_id = ?), true)
              """)
          .params(a, a, id, a)
          .update();
    return id;
  }

  private void parar(long aluno) {
    dono.sql("UPDATE aluno SET situacao = 'INATIVO' WHERE id = ?").param(aluno).update();
    dono.sql("UPDATE vinculo SET fim = current_date, saida = 'INTERRUPCAO' WHERE aluno_id = ?")
        .param(aluno)
        .update();
  }

  /** O banco inteiro em texto: pega também a tabela que alguém criar e esquecer de limpar. */
  private String tudo() {
    StringBuilder b = new StringBuilder();
    dono.sql(
            """
            SELECT table_name FROM information_schema.tables
            WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
            """)
        .query(String.class)
        .list()
        .forEach(t ->
            b.append(
                dono.sql("SELECT coalesce(string_agg(t::text, E'\\n'), '') FROM \"" + t + "\" t")
                    .query(String.class)
                    .single()));
    return b.toString();
  }

  private static JsonNode secao(JsonNode l, String id) {
    return l.valueStream()
        .filter(x -> x.path("id").asString().equals(id))
        .findFirst()
        .orElseThrow(() -> new AssertionError("sem " + id + " em " + l));
  }

  @Test
  void pedidoTemPrazoESeConcluiUmaVez() {
    JsonNode x = d.pedir("POST", ROTA + "/pedidos", pedido("ACESSO", "alunos", ana)).corpo();
    assertThat(x.path("prazo").asString()).isEqualTo(HOJE.plusDays(15).toString());
    assertThat(x.path("situacao").asString()).isEqualTo("ABERTO");
    assertThat(x.path("titular").path("nome").asString()).isEqualTo("Ana");
    String rota = ROTA + "/pedidos/" + x.path("id").asLong();
    assertThat(codigo(d.pedir("PUT", rota, Map.of("situacao", "ATENDIDO", "resposta", " "))))
        .isEqualTo("dados_invalidos");
    assertThat(codigo(d.pedir("PUT", rota, Map.of("situacao", "ABERTO", "resposta", "x"))))
        .isEqualTo("dados_invalidos");
    Map<String, Object> fim = Map.of("situacao", "ATENDIDO", "resposta", "Entregue");
    assertThat(d.pedir("PUT", rota, fim).corpo().path("concluidoEm").isNull()).isFalse();
    assertThat(codigo(d.pedir("PUT", rota, fim))).isEqualTo("pedido_concluido");
    assertThat(d.get(rota).corpo().path("resposta").asString()).isEqualTo("Entregue");
    assertThat(d.get(ROTA).corpo().path("pedidos")).hasSize(1);
    assertThat(d.get(ROTA + "/pedidos/99").status()).isEqualTo(404);
    assertThat(codigo(d.pedir("POST", ROTA + "/pedidos", pedido("ACESSO", "alunos", 999))))
        .isEqualTo("nao_encontrado");
    assertThat(contar("auditoria WHERE campos::text LIKE '%detalhe-do-pedido%'")).isZero();
  }

  @Test
  void soADirecao() {
    Cliente s = como(Cargo.SECRETARIA);
    assertThat(s.get(ROTA).status()).isEqualTo(403);
    assertThat(s.get(ROTA + "/titulares").status()).isEqualTo(403);
    assertThat(s.get(ROTA + "/pedidos/1").status()).isEqualTo(403);
    assertThat(s.pedir("POST", ROTA + "/pedidos", pedido("ACESSO", "alunos", ana)).status())
        .isEqualTo(403);
    assertThat(
            s.pedir("PUT", ROTA + "/pedidos/1", Map.of("situacao", "NEGADO", "resposta", "x"))
                .status())
        .isEqualTo(403);
    assertThat(s.pedir("POST", ROTA + "/exportacao", Map.of("tipo", "alunos", "id", ana)).status())
        .isEqualTo(403);
    assertThat(
            s.pedir(
                    "POST",
                    ROTA + "/anonimizacao",
                    Map.of("tipo", "alunos", "id", ana, "senha", SENHA, "palavra", "ANONIMIZAR"))
                .status())
        .isEqualTo(403);
  }

  @Test
  void aCopiaTrazOsDadosDaPessoaEFicaNaAuditoria() {
    terminarOLivro();
    presenca(turma, HOJE, ana, "PRESENTE");
    long mae = responsavel("Mãe", ana);
    p.pedir("POST", "/api/alunos/" + ana + "/anotacoes", Map.of("texto", "gosta de música"));
    JsonNode l = d.pedir("POST", ROTA + "/exportacao", Map.of("tipo", "alunos", "id", ana)).corpo();
    l.forEach(x ->
        x.path("linhas").forEach(n -> assertThat(n).as("" + x).hasSize(x.path("colunas").size())));
    assertThat(l.get(0).path("id").asString()).isEqualTo("cadastro");
    assertThat(l.get(0).path("linhas").get(0).toString()).contains("\"Ana\"");
    assertThat(secao(l, "responsaveis").path("linhas").toString()).contains("Mãe", "11912345678");
    assertThat(secao(l, "turmas").path("linhas").get(0).get(0).asString()).isEqualTo("Um");
    assertThat(secao(l, "notas").path("linhas").size()).isGreaterThan(5);
    assertThat(secao(l, "notas").path("linhas").get(0).get(3).isNumber()).isTrue();
    assertThat(secao(l, "presencas").path("linhas")).isNotEmpty();
    assertThat(secao(l, "resultados").path("linhas").toString()).contains("APROVADO");
    // De outra pessoa, nada.
    assertThat(l.toString()).doesNotContain("Beto");
    assertThat(contar("auditoria WHERE acao = 'EXPORTOU' AND pessoa_id = " + ana)).isEqualTo(1);

    l = d.pedir("POST", ROTA + "/exportacao", Map.of("tipo", "responsaveis", "id", mae)).corpo();
    assertThat(secao(l, "alunos").path("linhas").toString()).contains("Ana");
    l = d.pedir("POST", ROTA + "/exportacao", Map.of("tipo", "equipe", "id", daniel)).corpo();
    assertThat(secao(l, "acesso").path("linhas").toString()).contains("PROFESSOR");
    assertThat(l.toString()).doesNotContain("argon2");
    long tv = ids.get(Cargo.PAINEL);
    assertThat(d.pedir("POST", ROTA + "/exportacao", Map.of("tipo", "equipe", "id", tv)).status())
        .isEqualTo(404);
    assertThat(d.pedir("POST", ROTA + "/exportacao", Map.of("tipo", "outros", "id", ana)).status())
        .isEqualTo(400);
  }

  @Test
  void anonimizarApagaAPessoaDeTodoOSistemaEMantemAsNotas() {
    // Um nome que não aparece em mais nada no banco, e outro que já foi dela.
    String nome = "Anastácia Quimera";
    Cliente s = como(Cargo.SECRETARIA);
    long mae = responsavel("Filomena Quimera", ana);
    long pai = responsavel("Pai Dos Dois", ana, beto);
    JsonNode ficha = s.get("/api/alunos/" + ana).corpo();
    Map<String, Object> f = new HashMap<>();
    for (String k : List.of("genero", "entrada", "nascimento", "email")) f.put(k, ficha.path(k));
    f.put("endereco", Endereco.VAZIO);
    List<Object> vinculos = new ArrayList<>();
    for (JsonNode v : ficha.path("responsaveis")) {
      Map<String, Object> x = new HashMap<>();
      for (String k :
          List.of(
              "responsavelId",
              "nome",
              "telefone",
              "email",
              "parentesco",
              "principal",
              "recebeComunicados")) x.put(k, v.path(k));
      vinculos.add(x);
    }
    f.put("responsaveis", vinculos);
    f.put("cpf", "52998224725");
    f.put("telefone", "11987651234");
    f.put("observacao", "segredo-da-familia");
    for (String n : List.of("Nome Antigo Dela", nome)) {
      f.put("nome", n);
      var r = s.pedir("PUT", "/api/alunos/" + ana, f);
      assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    }
    completar(p, turma, ana, BOAS);
    completar(p, turma, beto, RUINS);
    fecharLivro(turma);
    long notas = contar("nota WHERE aluno_id = " + ana);
    p.pedir("POST", "/api/alunos/" + ana + "/anotacoes", Map.of("texto", "anotacao-secreta"));
    dono.sql(
            """
            INSERT INTO observacao_boletim (turma_id, ciclo, aluno_id, texto, por_id, por, em)
            SELECT turma_id, ciclo, ?, 'observacao-secreta', ?, 'x', now() FROM turma_ciclo LIMIT 1
            """)
        .params(ana, daniel)
        .update();
    for (String tipo : List.of("MATRICULA", "HISTORICO"))
      s.pedir("POST", "/api/documentos", Map.of("tipo", tipo, "alunoId", ana));
    assertThat(contar("documento WHERE aluno_id = " + ana)).isPositive();
    presenca(turma, HOJE.minusDays(7), ana, "PRESENTE");
    presenca(turma, HOJE.minusDays(14), ana, "PRESENTE");
    dono.sql(
            """
            UPDATE presenca SET situacao = 'JUSTIFICADO', justificativa = 'doenca-secreta'
            WHERE aluno_id = ?
            """)
        .param(ana)
        .update();
    dono.sql(
            """
            INSERT INTO correcao (aula_id, mudancas, motivo, situacao, por_id, por, em)
            SELECT id, jsonb_build_array(
              jsonb_build_object('alunoId', ?, 'justificativa', 'doenca-secreta', 'de', 'AUSENTE',
                'para', 'JUSTIFICADO'),
              jsonb_build_object('alunoId', ?, 'justificativa', 'a-do-beto', 'de', 'AUSENTE',
                'para', 'JUSTIFICADO')), 'x', 'PENDENTE', ?, 'x', now() FROM aula LIMIT 1
            """)
        .params(ana, beto, daniel)
        .update();
    for (String situacao : List.of("FEITA", "MARCADA"))
      dono.sql(
              """
              INSERT INTO reposicao (aluno_id, turma_id, data_falta, professor_id, data, inicio,
                fim, situacao, feito, por, em)
              SELECT ?, turma_id, data, ?, data + ?, '08:00', '09:00', ?, 'feito-secreto', 'x',
                now() FROM aula ORDER BY id OFFSET ? LIMIT 1
              """)
          .params(ana, daniel, 1, situacao, situacao.equals("FEITA") ? 0 : 1)
          .update();
    dono.sql(
            """
            INSERT INTO notificacao (usuario_id, tipo, texto, dados, chaves)
            SELECT id, 'HORARIO', 'REPOSICAO', jsonb_build_object('aluno', ?::text), '{}'
            FROM usuario
            """)
        .param(nome)
        .update();
    dono.sql("UPDATE fechamento SET conferir = jsonb_build_array(?::text, 'Beto')")
        .param(nome)
        .update();
    dono.sql(
            """
            INSERT INTO movimento (ficha, ficha_id, tipo, dados, por) VALUES
              ('TURMA', ?, 'ALUNO_ENTROU', '{"aluno": "Nome Antigo Dela"}', 'x'),
              ('TURMA', ?, 'ALUNO_ENTROU', '{"aluno": "Beto"}', 'x')
            """)
        .params(turma, turma)
        .update();
    s.pedir("PUT", "/api/fotos/alunos/" + ana, Map.of("imagem", imagem()));
    s.pedir(
        "POST",
        "/api/alunos/" + ana + "/imagem",
        Map.of("responsavelId", mae, "data", HOJE.toString()));
    d.pedir("POST", ROTA + "/pedidos", pedido("EXCLUSAO", "alunos", ana));

    assertThat(anonimizar("alunos", ana)).isEqualTo("titular_ativo");
    parar(ana);
    assertThat(anonimizar("alunos", ana, "outra-senha", "ANONIMIZAR"))
        .isEqualTo("senha_atual_incorreta");
    assertThat(dono.sql("SELECT max(tentativas) FROM usuario").query(Integer.class).single())
        .isEqualTo(1);
    assertThat(anonimizar("alunos", ana, SENHA, "anonimizar")).isEqualTo("palavra_incorreta");
    List<String> segredos =
        List.of(
            nome,
            "Nome Antigo Dela",
            "anastacia",
            "Filomena",
            "52998224725",
            "11987651234",
            "11912345678 filomena",
            "segredo-da-familia",
            "anotacao-secreta",
            "observacao-secreta",
            "doenca-secreta",
            "feito-secreto",
            "detalhe-do-pedido");
    assertThat(tudo()).contains(nome, "doenca-secreta", "Nome Antigo Dela", "detalhe-do-pedido");
    assertThat(anonimizar("alunos", ana)).isEqualTo("aceitou");
    String depois = tudo();
    for (String x : segredos) assertThat(depois.contains(x)).as(x).isFalse();
    // O que é dos outros fica.
    assertThat(depois).contains("Pai Dos Dois", "a-do-beto", "Beto");
    assertThat(contar("foto")).isZero();
    assertThat(contar("nota WHERE aluno_id = " + ana)).isEqualTo(notas);
    assertThat(contar("resultado WHERE aluno_id = " + ana)).isEqualTo(1);
    assertThat(contar("reposicao WHERE aluno_id = " + ana)).isEqualTo(1);
    assertThat(contar("auditoria WHERE pessoa_tipo = 'alunos' AND pessoa_id = " + ana))
        .isGreaterThan(5);
    assertThat(
            contar(
                "auditoria WHERE campos::text LIKE '%\"anonimizado\"%true%' AND acao = 'ALTEROU'"))
        .isPositive();
    assertThat(anonimizar("alunos", ana)).isEqualTo("anonimizado");
    assertThat(
            codigo(
                s.pedir("POST", "/api/alunos/" + ana + "/situacao", Map.of("situacao", "ATIVO"))))
        .isEqualTo("anonimizado");
    // As telas que juntam dados continuam abrindo.
    for (String r :
        List.of(
            "alunos",
            "alunos/" + ana,
            "turmas",
            "turmas/" + turma,
            "painel",
            "documentos",
            "lgpd",
            "lgpd/titulares",
            "seguranca/auditoria",
            "turmas/" + turma + "/notas",
            "turmas/" + turma + "/fechamento",
            "reposicoes")) assertThat(d.get("/api/" + r).status()).as(r).isEqualTo(200);
    long doc = dono.sql("SELECT max(id) FROM documento").query(Long.class).single();
    assertThat(d.get("/api/documentos/" + doc).corpo().path("aluno").path("nome").asString())
        .isEqualTo("Anonimizado");
  }

  private static String imagem() {
    try {
      ByteArrayOutputStream b = new ByteArrayOutputStream();
      ImageIO.write(new BufferedImage(320, 320, BufferedImage.TYPE_INT_RGB), "jpeg", b);
      return "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(b.toByteArray());
    } catch (IOException e) {
      throw new IllegalStateException(e);
    }
  }

  @Test
  void quemTemAlunoAtivoEAEquipeNaoSaoAnonimizados() {
    long mae = responsavel("Mãe", ana);
    JsonNode l = d.get(ROTA + "/titulares").corpo();
    List<String> livres = new ArrayList<>();
    l.forEach(t -> {
      if (t.path("anonimizavel").asBoolean()) livres.add(t.path("nome").asString());
    });
    assertThat(livres).isEmpty();
    assertThat(l.toString()).contains("Mãe", "Ana", "professor").doesNotContain("painel");
    assertThat(anonimizar("responsaveis", mae)).isEqualTo("titular_ativo");
    assertThat(anonimizar("equipe", daniel)).isEqualTo("dados_invalidos");
    parar(ana);
    assertThat(anonimizar("responsaveis", mae)).isEqualTo("aceitou");
    assertThat(d.get(ROTA + "/titulares").corpo().toString()).doesNotContain("Mãe");
    // Só o responsável: o aluno continua com nome.
    assertThat(d.get("/api/alunos/" + ana).corpo().path("nome").asString()).isEqualTo("Ana");
  }

  /**
   * Tabela nova ligada a aluno ou responsável para aqui: o módulo dela precisa entregar os dados na
   * cópia e limpá-los na anonimização (DadosPessoais). Só depois entra nesta lista.
   */
  @Test
  void todaTabelaLigadaAPessoaFoiConsiderada() {
    assertThat(
            dono.sql(
                    """
                    SELECT DISTINCT conrelid::regclass::text FROM pg_constraint
                    WHERE contype = 'f' AND confrelid IN ('aluno'::regclass, 'responsavel'::regclass)
                    """)
                .query(String.class)
                .list())
        .containsExactlyInAnyOrder(
            "aluno_responsavel",
            "pedido_livro",
            "percurso",
            "nivelamento",
            "anotacao",
            "vinculo",
            "presenca",
            "entrega",
            "reposicao",
            "nota",
            "alteracao_nota",
            "observacao_boletim",
            "resultado",
            "documento",
            "contrato",
            "presenca_no_clube",
            "aluno_no_champions",
            "nota_thematic",
            "autorizacao_imagem");
  }

  /** Uma aplicação invadida não consegue usar a limpeza para apagar rastros. */
  @Test
  void aAuditoriaSoMudaPelaFuncaoEDepoisDeAnonimizar() {
    d.pedir("POST", ROTA + "/exportacao", Map.of("tipo", "alunos", "id", ana));
    assertThatThrownBy(
            () -> app.sql("SELECT esquecer_pessoa('alunos', ?)").param(ana).query().listOfRows())
        .hasMessageContaining("anonimizar");
    assertThatThrownBy(
            () -> app.sql("SELECT esquecer_pessoa('equipe', ?)").param(daniel).query().listOfRows())
        .hasMessageContaining("anonimizar");
    assertThatThrownBy(() ->
            app.sql("SET cca.esquecendo = 'sim'; UPDATE auditoria SET campos = '[]'").update())
        .hasMessageContaining("permission denied");
    assertThatThrownBy(() -> dono.sql("DELETE FROM auditoria").update())
        .hasMessageContaining("imutável");
    assertThatThrownBy(() -> dono.sql("UPDATE auditoria SET campos = '[]'").update())
        .hasMessageContaining("imutável");
  }

  @Test
  void quemSaiuHaMaisTempoQueOPrazoApareceParaADirecaoDecidir() {
    parar(ana);
    assertThat(d.get(ROTA).corpo().path("vencidos")).isEmpty();
    dono.sql("UPDATE aluno SET entrada = '2015-01-01'").update();
    dono.sql(
            """
            INSERT INTO movimento (ficha, ficha_id, tipo, por, em)
            VALUES ('ALUNO', ?, 'INATIVO', 'x', now() - interval '6 years')
            """)
        .param(ana)
        .update();
    JsonNode v = d.get(ROTA).corpo().path("vencidos");
    assertThat(v).hasSize(1);
    assertThat(v.get(0).path("nome").asString()).isEqualTo("Ana");
    dono.sql(
            "INSERT INTO configuracao (chave, valor) VALUES ('seguranca', '{\"retencaoAnos\":"
                + " 10}')")
        .update();
    assertThat(d.get(ROTA).corpo().path("vencidos")).isEmpty();
  }

  @Test
  void fotoSemAutorizacaoApareceNoPainel() {
    como(Cargo.SECRETARIA).pedir("PUT", "/api/fotos/alunos/" + ana, Map.of("imagem", imagem()));
    JsonNode l = d.get(ROTA).corpo().path("semAutorizacao");
    assertThat(l).hasSize(1);
    assertThat(l.get(0).path("nome").asString()).isEqualTo("Ana");
  }
}
