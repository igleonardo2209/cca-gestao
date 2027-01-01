package br.com.cca.gestao.matriculas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

class MatriculasTest extends ComTurma {
  private static final String ROTA = "/api/matriculas";
  private static final String CPF = "11144477735";
  private static final int ANO = HOJE.getYear();

  private Cliente s;
  private long ana;
  private long mae;

  @BeforeEach
  void preparar() {
    s = como(Cargo.SECRETARIA);
    ana = aluno("Ana", turma("Canadá", pessoa(Cargo.PROFESSOR, "daniel"), "08:00", "09:00"));
    estuda(ana, 4);
    mae = responsavel("Mãe", "11912345678", true);
  }

  private void estuda(long aluno, long livro) {
    dono.sql("DELETE FROM percurso WHERE aluno_id = ?").param(aluno).update();
    dono.sql(
            """
            INSERT INTO percurso (aluno_id, ordem, idioma_id, livro_id, situacao)
            SELECT ?, 0, idioma_id, id, 'EM_CURSO' FROM livro WHERE id = ?
            """)
        .params(aluno, livro)
        .update();
  }

  private long responsavel(String nome, String telefone, boolean principal) {
    long id =
        dono.sql(
                """
                INSERT INTO responsavel (nome, telefone, email, endereco) VALUES (?, ?, '',
                  '{"cep":"73750000","logradouro":"Rua A","numero":"5","complemento":"","bairro":"Leste","cidade":"Planaltina","uf":"GO"}')
                RETURNING id
                """)
            .params(nome, telefone)
            .query(Long.class)
            .single();
    dono.sql(
            """
            INSERT INTO aluno_responsavel VALUES
              (?, (SELECT count(*) FROM aluno_responsavel WHERE aluno_id = ?), ?, 'MAE', ?, true)
            """)
        .params(ana, ana, id, principal)
        .update();
    return id;
  }

  private void nasceu(LocalDate dia) {
    dono.sql("UPDATE aluno SET nascimento = ? WHERE id = ?").params(dia, ana).update();
  }

  private JsonNode opcoes() {
    Resposta r = s.get(ROTA + "/opcoes/" + ana);
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    return r.corpo();
  }

  /** O que a tela manda: o que o sistema sugeriu, com os CPFs completados. */
  private ObjectNode pedido() {
    JsonNode o = opcoes();
    JsonNode curso = o.path("cursos").get(0);
    ObjectNode condicoes =
        o.path("modelos")
            .valueStream()
            .filter(m -> m.path("id").equals(curso.path("modeloId")))
            .findFirst()
            .orElse(o.path("modelos").get(0))
            .path("condicoes")
            .deepCopy()
            .asObject();
    condicoes.put("desconto", 3000).put("material", 63990);
    ObjectNode pessoa = o.path("pessoa").deepCopy().asObject();
    pessoa.put("cpf", CPF).put("responsavelCpf", CPF);
    ObjectNode p = Cliente.JSON.createObjectNode();
    p.put("alunoId", ana).put("tipo", "MATRICULA").put("ano", ANO).put("campanha", "CAMPANHA");
    p.set("idioma", curso.path("idioma"));
    p.putNull("modeloId");
    p.set("pessoa", pessoa);
    p.set("condicoes", condicoes);
    return p;
  }

  private Resposta enviar(JsonNode p) {
    return s.pedir("POST", ROTA, p);
  }

  private JsonNode emitir(JsonNode p) {
    Resposta r = enviar(p);
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    return r.corpo();
  }

  private static String codigo(Resposta r) {
    return r.status() == 200 ? "aceitou" : r.codigo();
  }

  private String comPessoa(String campo, Object valor) {
    ObjectNode p = pedido();
    p.path("pessoa").asObject().set(campo, Cliente.JSON.valueToTree(valor));
    return codigo(s.pedir("POST", ROTA + "/previa", p));
  }

  private String comCondicao(String campo, Object valor) {
    ObjectNode p = pedido();
    p.path("condicoes").asObject().set(campo, Cliente.JSON.valueToTree(valor));
    return codigo(enviar(p));
  }

  private Resposta assinar(long id, LocalDate data, Long... copias) {
    return s.pedir(
        "PUT",
        ROTA + "/" + id + "/assinatura",
        Map.of("data", data.toString(), "anexoIds", List.of(copias)));
  }

  private long copia(String nome) {
    return s.enviar("/api/arquivos", "arquivo", nome, "%PDF-1.7 x".getBytes())
        .corpo()
        .path("id")
        .asLong();
  }

  @Test
  void preencheOContratoSozinhoComAContaDosValores() {
    ObjectNode p = pedido();
    p.path("condicoes").asObject().put("parcelas", 10).put("desconto", 5000).put("material", 70000);
    JsonNode c = emitir(p);
    assertThat(c.path("numero").asString()).isEqualTo("0001/" + ANO);
    assertThat(c.path("situacao").asString()).isEqualTo("EMITIDO");
    assertThat(c.path("data").asString()).isEqualTo(HOJE.toString());
    assertThat(c.path("quadro").asString()).contains("R$ 1.999,00", "10 parcelas", "R$ 149,90");
    assertThat(c.path("texto").asString()).contains("R$ 700,00");
    assertThat(c.path("quadro").asString() + c.path("texto").asString())
        .doesNotContainPattern("\\[[A-ZÀ-Ú][^\\]]*\\]");
    assertThat(c.at("/empresa/razaoSocial").asString()).isEqualTo("CCA IDIOMAS EIRELI");
    assertThat(c.at("/empresa/cidade").asString()).isEqualTo("Planaltina - GO");
    assertThat(c.at("/pessoa/responsavel").asString()).isEqualTo("Mãe");
    assertThat(c.path("por").asString()).isEqualTo("secretaria");
    assertThat(s.get("/api/alunos/" + ana).corpo().toString()).contains("CONTRATO_MATRICULA");
    assertThat(contar("auditoria WHERE modulo = 'matriculas' AND acao = 'CRIOU'")).isEqualTo(1);
    JsonNode visto = s.get(ROTA + "/" + c.path("id").asLong()).corpo();
    assertThat(visto).isEqualTo(c);
    assertThat(contar("auditoria WHERE modulo = 'matriculas' AND acao = 'CONSULTOU'")).isEqualTo(1);
  }

  @Test
  void acimaDoLimiteDeDescontoSoADirecaoEmite() {
    Cliente d = como(Cargo.DIRECAO);
    ObjectNode regra = d.get("/api/configuracoes").corpo().path("contrato").asObject();
    assertThat(regra.path("descontoMaximo").isNull()).isTrue();
    assertThat(
            d.pedir("PUT", "/api/configuracoes/contrato", regra.put("descontoMaximo", -1)).status())
        .isEqualTo(400);
    var r = d.pedir("PUT", "/api/configuracoes/contrato", regra.put("descontoMaximo", 3000));
    assertThat(r.corpo().at("/historico/contrato/0/mudancas/0/para").asString())
        .isEqualTo("R$ 30,00");
    try {
      assertThat(comCondicao("desconto", 3001)).isEqualTo("desconto_acima");
      assertThat(s.pedir("PUT", "/api/configuracoes/contrato", regra).codigo())
          .isEqualTo("sem_permissao");
      assertThat(contar("contrato")).isZero();
      ObjectNode p = pedido();
      p.path("condicoes").asObject().put("desconto", 3001);
      assertThat(s.pedir("POST", ROTA + "/previa", p).codigo()).isEqualTo("desconto_acima");
      assertThat(d.pedir("POST", ROTA, p).status()).isEqualTo(200);
      assertThat(comCondicao("desconto", 3000)).isEqualTo("contrato_repetido");
    } finally {
      d.pedir("PUT", "/api/configuracoes/contrato", regra.putNull("descontoMaximo"));
    }
  }

  @Test
  void aPreviaNaoNumeraNemGuarda() {
    JsonNode c = s.pedir("POST", ROTA + "/previa", pedido()).corpo();
    assertThat(c.path("id").isNull() && c.path("numero").isNull()).isTrue();
    assertThat(contar("contrato")).isZero();
  }

  @Test
  void depoisDeEmitidoNadaMudaNoPapel() {
    JsonNode c = emitir(pedido());
    dono.sql("UPDATE aluno SET nome = 'Outro Nome' WHERE id = ?").param(ana).update();
    ObjectNode novo =
        (ObjectNode) como(Cargo.DIRECAO).get("/api/configuracoes").corpo().path("contrato");
    novo.put("texto", "Outro texto");
    assertThat(como(Cargo.DIRECAO).pedir("PUT", "/api/configuracoes/contrato", novo).status())
        .isEqualTo(200);
    JsonNode v = s.get(ROTA + "/" + c.path("id").asLong()).corpo();
    assertThat(v.path("texto")).isEqualTo(c.path("texto"));
    assertThat(v.at("/pessoa/nome").asString()).isEqualTo("Ana");
    // Nem uma aplicação invadida reescreve.
    for (String x :
        List.of(
            "UPDATE contrato SET texto = 'x'",
            "UPDATE contrato SET condicoes = '{}'",
            "DELETE FROM contrato"))
      assertThatThrownBy(() -> app.sql(x).update()).hasMessageContaining("permission denied");
  }

  @Test
  void umValidoPorCursoEAnoECanceladoNaoRepeteONumero() {
    long id = emitir(pedido()).path("id").asLong();
    assertThat(codigo(enviar(pedido()))).isEqualTo("contrato_repetido");
    assertThat(emitir(pedido().put("ano", ANO + 1)).path("numero").asString())
        .isEqualTo("0002/" + ANO);
    String cancelar = ROTA + "/" + id + "/cancelamento";
    assertThat(codigo(s.pedir("POST", cancelar, Map.of("motivo", " "))))
        .isEqualTo("dados_invalidos");
    JsonNode c = s.pedir("POST", cancelar, Map.of("motivo", " Turma errada ")).corpo();
    assertThat(c.path("situacao").asString()).isEqualTo("CANCELADO");
    assertThat(c.path("motivo").asString()).isEqualTo("Turma errada");
    assertThat(codigo(s.pedir("POST", cancelar, Map.of("motivo", "x"))))
        .isEqualTo("contrato_cancelado");
    assertThat(codigo(assinar(id, HOJE))).isEqualTo("contrato_cancelado");
    assertThat(emitir(pedido()).path("numero").asString()).isEqualTo("0003/" + ANO);
    JsonNode l = s.get(ROTA + "/aluno/" + ana).corpo();
    assertThat(l.valueStream().map(x -> x.path("numero").asString().substring(0, 4)))
        .containsExactly("0003", "0002", "0001");
  }

  @Test
  void duasPessoasAoMesmoTempoNaoFazemDoisContratos() {
    ObjectNode p = pedido();
    List<Cliente> l = List.of(s, como(Cargo.DIRECAO), como(Cargo.SECRETARIA));
    List<CompletableFuture<String>> f =
        l.stream()
            .map(c -> CompletableFuture.supplyAsync(() -> codigo(c.pedir("POST", ROTA, p))))
            .toList();
    assertThat(f.stream().map(CompletableFuture::join))
        .containsExactlyInAnyOrder("aceitou", "contrato_repetido", "contrato_repetido");
    assertThat(contar("contrato")).isEqualTo(1);
  }

  @Test
  void quemAssinaPrecisaDeCpf() {
    nasceu(HOJE.minusYears(12));
    assertThat(opcoes().at("/aluno/menor").asBoolean()).isTrue();
    assertThat(comPessoa("responsavelId", null)).isEqualTo("responsavel_obrigatorio");
    for (String x : List.of("", "11111111111"))
      assertThat(comPessoa("responsavelCpf", x)).isEqualTo("dados_invalidos");
    assertThat(comPessoa("responsavelId", 9999)).isEqualTo("dados_invalidos");
    assertThat(comPessoa("cpf", "")).isEqualTo("aceitou");
    nasceu(HOJE.minusYears(18));
    assertThat(comPessoa("cpf", "")).isEqualTo("dados_invalidos");
    assertThat(comPessoa("responsavelId", null)).isEqualTo("aceitou");
    for (var x : Map.of("celular", "123", "cep", "1", "rg", "x".repeat(151)).entrySet())
      assertThat(comPessoa(x.getKey(), x.getValue())).as(x.getKey()).isEqualTo("dados_invalidos");
    // Sem responsável no contrato, o CPF dele não fica guardado.
    ObjectNode p = pedido();
    p.path("pessoa").asObject().putNull("responsavelId");
    assertThat(emitir(p).at("/pessoa/responsavelCpf").asString()).isEmpty();
  }

  @Test
  void recusaValoresQueNaoFecham() {
    for (var x :
        List.of(
            Map.entry("desconto", 19990),
            Map.entry("parcelas", 0),
            Map.entry("dia", 32),
            Map.entry("material", -1),
            Map.entry("desconto", 10.5),
            Map.entry("cargaHoraria", 2001)))
      assertThat(comCondicao(x.getKey(), x.getValue())).as("" + x).isEqualTo("dados_invalidos");
    assertThat(comCondicao("material", null)).isEqualTo("dados_invalidos");
    assertThat(codigo(enviar(pedido().put("ano", ANO - 1)))).isEqualTo("dados_invalidos");
    assertThat(codigo(enviar(pedido().put("campanha", " ")))).isEqualTo("dados_invalidos");
    assertThat(codigo(enviar(pedido().put("idioma", "Klingon")))).isEqualTo("dados_invalidos");
    assertThat(codigo(enviar(pedido().put("alunoId", 999)))).isEqualTo("nao_encontrado");
    ObjectNode p = pedido();
    dono.sql("UPDATE aluno SET situacao = 'INATIVO' WHERE id = ?").param(ana).update();
    assertThat(codigo(enviar(p))).isEqualTo("aluno_inativo");
    assertThat(contar("contrato")).isZero();
  }

  @Test
  void aMensalidadeEADoModeloDoLivro() {
    Map<String, Integer> valores =
        Map.of(
            "Interchange Intro", 19990,
            "Passages 2", 19990,
            "Global Changer Starter", 19990,
            "Espacio Joven A1", 19990,
            "Guess What III", 17990,
            "Pippa and Pop II", 17990);
    valores.forEach((livro, valor) -> {
      dono.sql("DELETE FROM contrato").update();
      estuda(
          ana,
          dono.sql("SELECT id FROM livro WHERE nome = ?").param(livro).query(Long.class).single());
      ObjectNode p = pedido();
      p.path("condicoes").asObject().put("parcela", 1);
      // Com a coleção em um modelo, a escolha não vale.
      p.put("modeloId", valor == 19990 ? 2 : 1);
      assertThat(emitir(p).at("/condicoes/parcela").asInt()).as(livro).isEqualTo(valor);
    });
    dono.sql("DELETE FROM contrato").update();
    long novo =
        dono.sql(
                """
                INSERT INTO livro (nome, colecao, idioma_id, publico)
                VALUES ('Novo', 'Coleção nova', 1, 'GERAL') RETURNING id
                """)
            .query(Long.class)
            .single();
    estuda(ana, novo);
    assertThat(opcoes().at("/cursos/0/modeloId").isNull()).isTrue();
    assertThat(codigo(enviar(pedido()))).isEqualTo("dados_invalidos");
    assertThat(emitir(pedido().put("modeloId", 2)).at("/condicoes/parcela").asInt())
        .isEqualTo(17990);
  }

  @Test
  void rematriculaSoComOPeriodoAberto() {
    Cliente d = como(Cargo.DIRECAO);
    Map<String, Object> aberto =
        Map.of("ano", ANO + 1, "inicio", HOJE.toString(), "fim", HOJE.plusDays(9).toString());
    assertThat(s.pedir("PUT", ROTA + "/periodo", aberto).status()).isEqualTo(403);
    assertThat(s.get(ROTA).corpo().path("periodo").isNull()).isTrue();
    ObjectNode p = pedido().put("tipo", "REMATRICULA").put("ano", ANO + 1);
    assertThat(codigo(enviar(p))).isEqualTo("rematricula_fechada");
    for (Map<String, Object> x :
        List.<Map<String, Object>>of(
            Map.of("ano", ANO + 1, "inicio", "" + HOJE, "fim", "" + HOJE.minusDays(1)),
            Map.of("ano", ANO + 2, "inicio", "" + HOJE, "fim", "" + HOJE),
            Map.of("ano", ANO, "inicio", "", "fim", "" + HOJE)))
      assertThat(codigo(d.pedir("PUT", ROTA + "/periodo", x))).isEqualTo("dados_invalidos");
    assertThat(d.pedir("PUT", ROTA + "/periodo", aberto).status()).isEqualTo(200);
    assertThat(opcoes().path("aberta").asInt()).isEqualTo(ANO + 1);
    JsonNode a = s.get(ROTA).corpo().at("/periodo/alunos/0");
    assertThat(a.path("aluno").asString()).isEqualTo("Ana");
    assertThat(a.path("turma").asString()).isEqualTo("Canadá");
    assertThat(a.path("situacao").asString()).isEqualTo("FALTA");
    long id = emitir(p).path("id").asLong();
    a = s.get(ROTA).corpo().at("/periodo/alunos/0");
    assertThat(a.path("situacao").asString()).isEqualTo("EMITIDO");
    assertThat(a.path("contratoId").asLong()).isEqualTo(id);
    assertThat(codigo(assinar(id, HOJE))).isEqualTo("aceitou");
    assertThat(s.get(ROTA).corpo().at("/periodo/alunos/0/situacao").asString())
        .isEqualTo("ASSINADO");
    s.pedir("POST", ROTA + "/" + id + "/cancelamento", Map.of("motivo", "x"));
    assertThat(s.get(ROTA).corpo().at("/periodo/alunos/0/situacao").asString()).isEqualTo("FALTA");
    // Matrícula nova para o ano não é renovação.
    emitir(pedido().put("ano", ANO + 1));
    assertThat(s.get(ROTA).corpo().at("/periodo/alunos")).isEmpty();
    dono.sql("UPDATE periodo_rematricula SET inicio = ?, fim = ?")
        .params(HOJE.minusDays(9), HOJE.minusDays(1))
        .update();
    assertThat(s.get(ROTA).corpo().at("/periodo/aberto").asBoolean()).isFalse();
    assertThat(opcoes().path("aberta").isNull()).isTrue();
  }

  /** Um .docx de verdade: serve de anexo em outros lugares, mas não é a cópia do papel. */
  private long documentoDeTexto() throws IOException {
    ByteArrayOutputStream b = new ByteArrayOutputStream();
    try (ZipOutputStream z = new ZipOutputStream(b)) {
      for (String i : List.of("[Content_Types].xml", "word/document.xml")) {
        z.putNextEntry(new ZipEntry(i));
        z.write('x');
      }
    }
    Resposta r = s.enviar("/api/arquivos", "arquivo", "contrato.docx", b.toByteArray());
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    return r.corpo().path("id").asLong();
  }

  @Test
  void aCopiaAssinadaEPdfOuImagemESoAbreParaQuemVeContratos() throws IOException {
    long id = emitir(pedido()).path("id").asLong();
    assertThat(codigo(assinar(id, HOJE.minusDays(1)))).isEqualTo("dados_invalidos");
    assertThat(codigo(assinar(id, HOJE.plusDays(1)))).isEqualTo("dados_invalidos");
    long texto = documentoDeTexto();
    assertThat(codigo(assinar(id, HOJE, texto))).isEqualTo("dados_invalidos");
    long pdf = copia("contrato.pdf");
    assertThat(codigo(assinar(id, HOJE, pdf, pdf))).isEqualTo("dados_invalidos");
    // A recusa não deixa meia assinatura.
    assertThat(contar("contrato WHERE situacao = 'EMITIDO'")).isEqualTo(1);
    JsonNode c = assinar(id, HOJE, pdf).corpo();
    assertThat(c.path("situacao").asString()).isEqualTo("ASSINADO");
    assertThat(c.at("/anexos/0/nome").asString()).isEqualTo("contrato.pdf");
    assertThat(s.get(ROTA + "/aluno/" + ana).corpo().at("/0/comCopia").asBoolean()).isTrue();
    assertThat(como(Cargo.PROFESSOR).get("/api/arquivos/" + pdf).status()).isEqualTo(404);
    long antes = contar("auditoria WHERE acao = 'CONSULTOU' AND modulo = 'matriculas'");
    assertThat(s.baixar("/api/arquivos/" + pdf).statusCode()).isEqualTo(200);
    assertThat(contar("auditoria WHERE acao = 'CONSULTOU' AND modulo = 'matriculas'"))
        .isEqualTo(antes + 1);
    // Trocar a cópia não assina de novo.
    assinar(id, HOJE);
    assertThat(contar("movimento WHERE tipo = 'CONTRATO_ASSINADO'")).isEqualTo(1);
    assertThat(contar("arquivo WHERE dono_tipo = 'contrato'")).isZero();
  }

  @Test
  void oFormularioVemDoCadastroEDoContratoAnterior() {
    long pai = responsavel("Pai", "11987654321", false);
    JsonNode o = opcoes();
    assertThat(o.path("renovacao").asBoolean()).isFalse();
    assertThat(o.path("responsaveis").valueStream().map(r -> r.path("id").asLong()))
        .containsExactly(mae, pai);
    JsonNode p = o.path("pessoa");
    // O aluno não tem endereço nem telefone: valem os de quem responde por ele.
    assertThat(p.path("endereco").asString()).isEqualTo("Rua A, 5");
    assertThat(p.path("cidade").asString()).isEqualTo("Planaltina - GO");
    assertThat(p.path("celular").asString()).isEqualTo("11912345678");
    assertThat(p.path("referencia2").asString()).isEqualTo("11987654321");
    assertThat(p.path("estadoCivil").asString()).isEqualTo("SOLTEIRO");
    assertThat(o.at("/modelos/0/condicoes").has("material")).isFalse();
    ObjectNode x = pedido();
    x.path("pessoa").asObject().put("rg", "1234").put("orgao", "SSP");
    emitir(x);
    p = opcoes().path("pessoa");
    assertThat(opcoes().path("renovacao").asBoolean()).isTrue();
    assertThat(p.path("rg").asString()).isEqualTo("1234");
    assertThat(p.path("responsavelCpf").asString()).isEqualTo(CPF);
    // Trocou quem responde: o CPF do outro não vem junto.
    dono.sql("UPDATE aluno_responsavel SET principal = responsavel_id = ? WHERE aluno_id = ?")
        .params(pai, ana)
        .update();
    p = opcoes().path("pessoa");
    assertThat(p.path("responsavelId").asLong()).isEqualTo(pai);
    assertThat(p.path("responsavelCpf").asString()).isEmpty();
  }

  @Test
  void oQueAPessoaDigitaNaoViraOutroCampo() {
    dono.sql("UPDATE aluno SET nome = 'Ana [Curso] **$1' WHERE id = ?").param(ana).update();
    ObjectNode c =
        (ObjectNode) como(Cargo.DIRECAO).get("/api/configuracoes").corpo().path("contrato");
    c.put("texto", "Eu, [Aluno], e [Responsável].");
    como(Cargo.DIRECAO).pedir("PUT", "/api/configuracoes/contrato", c);
    ObjectNode p = pedido();
    p.path("pessoa").asObject().putNull("responsavelId");
    assertThat(emitir(p).path("texto").asString()).isEqualTo("Eu, Ana [Curso] $1, e ____________.");
  }

  @Test
  void cadaUmSoComOQueECargoPermite() {
    long id = emitir(pedido()).path("id").asLong();
    ObjectNode p = pedido();
    for (Cargo cargo : List.of(Cargo.PROFESSOR, Cargo.PAINEL)) {
      Cliente x = como(cargo);
      for (String r : List.of("", "/alunos", "/opcoes/" + ana, "/aluno/" + ana, "/" + id))
        assertThat(x.get(ROTA + r).status()).as(cargo + r).isEqualTo(403);
      for (String r : List.of("", "/previa"))
        assertThat(x.pedir("POST", ROTA + r, p).status()).isEqualTo(403);
    }
    assertThat(s.get(ROTA + "/alunos").corpo().at("/0/idiomas").asString()).isEqualTo("Inglês");
    assertThat(s.get(ROTA + "/999").status()).isEqualTo(404);
    assertThat(s.get(ROTA + "/aluno/999").status()).isEqualTo(404);
  }

  @Test
  void aCopiaDaLgpdTrazOsContratosEAAnonimizacaoLimpa() {
    long id = emitir(pedido()).path("id").asLong();
    assinar(id, HOJE, copia("Contrato da Ana.pdf"));
    Cliente d = como(Cargo.DIRECAO);
    for (var x : Map.of("alunos", ana, "responsaveis", mae).entrySet()) {
      JsonNode l =
          d.pedir("POST", "/api/lgpd/exportacao", Map.of("tipo", x.getKey(), "id", x.getValue()))
              .corpo();
      JsonNode c =
          l.valueStream()
              .filter(z -> z.path("id").asString().equals("contratos"))
              .findFirst()
              .orElseThrow();
      assertThat(c.at("/linhas/0")).hasSize(c.path("colunas").size());
      assertThat(c.at("/linhas/0/1").asString()).isEqualTo("0001/" + ANO);
    }
    dono.sql("UPDATE aluno SET situacao = 'INATIVO' WHERE id = ?").param(ana).update();
    Resposta r =
        d.pedir(
            "POST",
            "/api/lgpd/anonimizacao",
            Map.of("tipo", "alunos", "id", ana, "senha", SENHA, "palavra", "ANONIMIZAR"));
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    JsonNode c = s.get(ROTA + "/" + id).corpo();
    assertThat(c.path("texto").asString() + c.path("quadro").asString()).isEmpty();
    assertThat(c.path("anexos")).isEmpty();
    assertThat(c.at("/pessoa/nome").asString()).isEqualTo("Anonimizado");
    assertThat(c.at("/pessoa/responsavel").asString()).isEqualTo("Anonimizado");
    assertThat(c.path("pessoa").toString()).doesNotContain(CPF, "Rua A", "11912345678");
    assertThat(c.path("numero").asString()).isEqualTo("0001/" + ANO);
    assertThat(c.at("/condicoes/parcela").asInt()).isEqualTo(19990);
    assertThat(contar("arquivo")).isZero();
  }

  @Test
  void anonimizarSoOResponsavelTambemLimpaOContratoQueEleAssinou() {
    long id = emitir(pedido()).path("id").asLong();
    assinar(id, HOJE, copia("contrato.pdf"));
    dono.sql("UPDATE aluno SET situacao = 'INATIVO' WHERE id = ?").param(ana).update();
    Resposta r =
        como(Cargo.DIRECAO)
            .pedir(
                "POST",
                "/api/lgpd/anonimizacao",
                Map.of("tipo", "responsaveis", "id", mae, "senha", SENHA, "palavra", "ANONIMIZAR"));
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    JsonNode c = s.get(ROTA + "/" + id).corpo();
    assertThat(c.path("texto").asString()).isEmpty();
    assertThat(c.path("pessoa").toString()).doesNotContain("Mãe", CPF, "11912345678");
    assertThat(contar("arquivo")).isZero();
  }
}
