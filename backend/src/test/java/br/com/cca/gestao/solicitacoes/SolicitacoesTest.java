package br.com.cca.gestao.solicitacoes;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class SolicitacoesTest extends ComTurma {
  private static final String ROTA = "/api/solicitacoes";

  private long daniel;
  private long minha;
  private long alheia;
  private Cliente p;
  private Cliente s;
  private Cliente d;

  @BeforeEach
  void preparar() {
    daniel = ids.get(Cargo.PROFESSOR);
    long outra = pessoa(Cargo.PROFESSOR, "outra");
    minha = turma("Canadá", daniel, "08:00", "09:00");
    alheia = turma("Noruega", outra, "10:00", "11:00");
    p = como(Cargo.PROFESSOR);
    s = como(Cargo.SECRETARIA);
    d = como(Cargo.DIRECAO);
  }

  private static Map<String, Object> dados(Object... campos) {
    Map<String, Object> c = new HashMap<>();
    c.put("tipo", "PROVA");
    c.put("setor", "SECRETARIA");
    c.put("livroId", 1);
    c.put("prova", "1-2");
    c.put("paginas", "");
    c.put("copias", 12);
    c.put("turmaId", null);
    c.put("assunto", "");
    c.put("detalhe", " Grampear ");
    c.put("prazo", null);
    c.put("urgente", false);
    for (int i = 0; i < campos.length; i += 2) c.put((String) campos[i], campos[i + 1]);
    return c;
  }

  private static JsonNode pedir(Cliente quem, Object... campos) {
    Resposta r = quem.pedir("POST", ROTA, dados(campos));
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    return r.corpo();
  }

  private static long id(JsonNode x) {
    return x.path("id").asLong();
  }

  private static Resposta mudar(Cliente quem, long id, String situacao, String texto) {
    return quem.pedir(
        "PUT", ROTA + "/" + id + "/situacao", Map.of("situacao", situacao, "texto", texto));
  }

  private static Resposta escrever(Cliente quem, long id, String texto) {
    return quem.pedir("POST", ROTA + "/" + id + "/mensagens", Map.of("texto", texto));
  }

  private static List<JsonNode> avisos(Cliente quem) {
    return quem.get("/api/notificacoes")
        .corpo()
        .path("itens")
        .valueStream()
        .filter(n -> n.path("tipo").asString().equals("SOLICITACAO"))
        .toList();
  }

  private static List<String> textos(Cliente quem) {
    return avisos(quem).stream().map(n -> n.path("texto").asString()).toList();
  }

  private static List<Long> lista(Cliente quem) {
    return quem.get(ROTA).corpo().valueStream().map(SolicitacoesTest::id).toList();
  }

  @Test
  void oPedidoChegaASecretariaESoAEla() {
    var x = pedir(p, "turmaId", minha);
    assertThat(x.path("situacao").asString()).isEqualTo("ABERTA");
    assertThat(x.path("minha").asBoolean()).isTrue();
    assertThat(x.path("paraMim").asBoolean()).isFalse();
    assertThat(x.path("podeAtender").asBoolean()).isFalse();
    assertThat(x.path("detalhe").asString()).isEqualTo("Grampear");
    assertThat(x.path("livro").asString()).isEqualTo("Interchange Intro");
    assertThat(x.path("turma").asString()).isEqualTo("Canadá");
    assertThat(x.path("historico")).hasSize(1);
    assertThat(x.has("autorId")).isFalse();
    assertThat(textos(p)).isEmpty();

    var daSecretaria = s.get(ROTA).corpo().get(0);
    assertThat(daSecretaria.path("paraMim").asBoolean()).isTrue();
    assertThat(daSecretaria.path("podeAtender").asBoolean()).isTrue();
    assertThat(daSecretaria.path("minha").asBoolean()).isFalse();
    var aviso = avisos(s).getFirst();
    assertThat(aviso.path("texto").asString()).isEqualTo("SOLICITACAO_NOVA");
    assertThat(aviso.path("rota").asString()).isEqualTo("/solicitacoes/" + id(x));
    assertThat(aviso.path("dados").path("prova").asString()).isEqualTo("1-2");

    // Para os outros, o pedido não existe: nem ver, nem mudar, nem escrever.
    for (Cliente c : List.of(como(Cargo.COORDENACAO), como("outra"))) {
      assertThat(lista(c)).isEmpty();
      assertThat(textos(c)).isEmpty();
      assertThat(c.get(ROTA + "/" + id(x)).codigo()).isEqualTo("nao_encontrado");
      assertThat(mudar(c, id(x), "CONCLUIDA", "").codigo()).isEqualTo("nao_encontrado");
      assertThat(escrever(c, id(x), "oi").codigo()).isEqualTo("nao_encontrado");
    }
    // A direção acompanha tudo, sem ser avisada do que não é para ela.
    var daDirecao = d.get(ROTA).corpo().get(0);
    assertThat(daDirecao.path("podeAtender").asBoolean()).isTrue();
    assertThat(daDirecao.path("paraMim").asBoolean()).isFalse();
    assertThat(textos(d)).isEmpty();
    assertThat(como(Cargo.PAINEL).get(ROTA).codigo()).isEqualTo("sem_permissao");
  }

  @Test
  void aCoordenacaoRecebeComOsDoisPerfis() {
    pedir(p, "setor", "COORDENACAO", "urgente", true);
    for (Cargo c : List.of(Cargo.COORDENACAO, Cargo.COORDENACAO_PROFESSOR)) {
      assertThat(textos(como(c))).containsExactly("SOLICITACAO_URGENTE");
      assertThat(lista(como(c))).hasSize(1);
    }
    assertThat(textos(s)).isEmpty();
  }

  @Test
  void doComecoAoFim() {
    long id = id(pedir(p));
    assertThat(avisos(s).getFirst().path("lida").asBoolean()).isFalse();
    assertThat(mudar(s, id, "ANDAMENTO", "").status()).isEqualTo(200);
    assertThat(avisos(s).getFirst().path("lida").asBoolean()).isTrue();
    assertThat(mudar(s, id, "ANDAMENTO", "").codigo()).isEqualTo("solicitacao_mudou");
    assertThat(mudar(s, id, "ABERTA", "").codigo()).isEqualTo("dados_invalidos");
    escrever(s, id, " Frente e verso? ");
    escrever(p, id, "Sim");
    assertThat(textos(s).getFirst()).isEqualTo("SOLICITACAO_MENSAGEM");
    var fim = mudar(s, id, "CONCLUIDA", "Na sua gaveta").corpo();
    assertThat(fim.path("historico").valueStream().map(h -> h.path("acao").asString()))
        .containsExactly("ABERTA", "ANDAMENTO", "MENSAGEM", "MENSAGEM", "CONCLUIDA");
    assertThat(fim.path("historico").get(2).path("texto").asString()).isEqualTo("Frente e verso?");
    assertThat(fim.path("historico").get(3).path("por").asString()).isEqualTo("professor");
    // Encerrada não reabre nem muda.
    assertThat(mudar(s, id, "RECUSADA", "x").codigo()).isEqualTo("solicitacao_mudou");
    assertThat(mudar(p, id, "CANCELADA", "").codigo()).isEqualTo("solicitacao_mudou");
    assertThat(textos(p))
        .containsExactly("SOLICITACAO_CONCLUIDA", "SOLICITACAO_MENSAGEM", "SOLICITACAO_ANDAMENTO");
  }

  private static Resposta finalizar(Cliente quem, long id) {
    return quem.pedir("POST", ROTA + "/" + id + "/finalizar", Map.of());
  }

  @Test
  void quemPediuFinalizaDepoisDeRealizada() {
    long id = id(pedir(p));
    assertThat(finalizar(p, id).status()).isEqualTo(409);
    mudar(s, id, "CONCLUIDA", "");
    assertThat(p.get(ROTA).corpo().get(0).path("podeFinalizar").asBoolean()).isTrue();
    // Quem atendeu e a direção veem, mas não finalizam pelo professor; para os outros, não existe.
    assertThat(s.get(ROTA).corpo().get(0).path("podeFinalizar").asBoolean()).isFalse();
    assertThat(finalizar(s, id).status()).isEqualTo(403);
    assertThat(finalizar(d, id).status()).isEqualTo(403);
    assertThat(finalizar(como("outra"), id).status()).isEqualTo(404);

    int antes = textos(s).size();
    var x = finalizar(p, id).corpo();
    assertThat(x.path("situacao").asString()).isEqualTo("CONCLUIDA");
    assertThat(x.path("finalizada").asBoolean()).isTrue();
    assertThat(x.path("podeFinalizar").asBoolean()).isFalse();
    assertThat(x.path("historico").get(2).path("acao").asString()).isEqualTo("FINALIZADA");
    assertThat(finalizar(p, id).status()).isEqualTo(409);
    assertThat(s.get(ROTA).corpo().get(0).path("finalizada").asBoolean()).isTrue();
    assertThat(textos(s)).hasSize(antes);

    long recusada = id(pedir(p));
    mudar(s, recusada, "RECUSADA", "Sem papel");
    assertThat(finalizar(p, recusada).corpo().path("situacao").asString()).isEqualTo("RECUSADA");
    long cancelada = id(pedir(p));
    mudar(p, cancelada, "CANCELADA", "");
    assertThat(finalizar(p, cancelada).status()).isEqualTo(409);
  }

  @Test
  void recusarPedeMotivoECancelarESoDeQuemPediu() {
    long id = id(pedir(p));
    assertThat(mudar(p, id, "CONCLUIDA", "").codigo()).isEqualTo("sem_permissao");
    assertThat(mudar(s, id, "RECUSADA", "  ").codigo()).isEqualTo("dados_invalidos");
    assertThat(mudar(s, id, "CANCELADA", "").codigo()).isEqualTo("sem_permissao");
    assertThat(mudar(d, id, "CANCELADA", "").codigo()).isEqualTo("sem_permissao");
    // Nada do que foi recusado ficou gravado.
    assertThat(p.get(ROTA + "/" + id).corpo().path("historico")).hasSize(1);
    assertThat(mudar(p, id, "CANCELADA", "").corpo().path("situacao").asString())
        .isEqualTo("CANCELADA");
    assertThat(textos(s)).containsExactly("SOLICITACAO_CANCELADA", "SOLICITACAO_NOVA");
    long outro = id(pedir(p));
    assertThat(mudar(s, outro, "RECUSADA", "Sem papel").status()).isEqualTo(200);
  }

  @Test
  void oAdministradorCancelaADeQualquerPessoaEElaFicaSabendo() {
    long id = id(pedir(p));
    Cliente adm = como(Cargo.ADMINISTRADOR);
    assertThat(d.get(ROTA + "/" + id).corpo().path("podeCancelar").asBoolean()).isFalse();
    assertThat(adm.get(ROTA + "/" + id).corpo().path("podeCancelar").asBoolean()).isTrue();
    assertThat(mudar(adm, id, "CANCELADA", "").status()).isEqualTo(200);
    assertThat(textos(p)).containsExactly("SOLICITACAO_CANCELADA");
    assertThat(textos(s)).containsExactly("SOLICITACAO_CANCELADA", "SOLICITACAO_NOVA");
    // O que é pedido à direção chega também a ele.
    pedir(p, "setor", "DIRECAO");
    assertThat(textos(adm)).contains("SOLICITACAO_NOVA");
  }

  @Test
  void recusaOIncompletoEOQueNaoExiste() {
    List<Map<String, Object>> errados = new ArrayList<>();
    for (String paginas : List.of("", "0", "8-5", "2001", "1-2-3", "a", "1,x"))
      errados.add(dados("tipo", "PAGINAS", "paginas", paginas));
    errados.add(dados("livroId", null));
    errados.add(dados("livroId", 999));
    errados.add(dados("prova", "2-3"));
    errados.add(dados("prova", null));
    for (Object copias : java.util.Arrays.asList(null, 0, 501, 1.5))
      errados.add(dados("copias", copias));
    errados.add(dados("tipo", "MATERIAL", "assunto", "  "));
    errados.add(dados("tipo", "OUTRO", "assunto", "x".repeat(121)));
    errados.add(dados("prazo", HOJE.minusDays(1).toString()));
    errados.add(dados("turmaId", alheia));
    errados.add(dados("turmaId", 999));
    errados.add(dados("setor", "PROFESSOR"));
    errados.add(dados("detalhe", "x".repeat(1001)));
    for (var e : errados)
      assertThat(p.pedir("POST", ROTA, e).codigo()).as("" + e).isEqualTo("dados_invalidos");
    assertThat(contar("solicitacao")).isZero();
    assertThat(contar("notificacao")).isZero();
    long id = id(pedir(p));
    assertThat(escrever(p, id, " ").codigo()).isEqualTo("dados_invalidos");
    assertThat(escrever(p, id, "x".repeat(1001)).codigo()).isEqualTo("dados_invalidos");
  }

  @Test
  void guardaSoOQueValeParaOTipo() {
    var m = pedir(p, "tipo", "MATERIAL", "assunto", " Cartolina ");
    for (String c : List.of("livroId", "prova", "copias"))
      assertThat(m.path(c).isNull()).as(c).isTrue();
    assertThat(m.path("assunto").asString()).isEqualTo("Cartolina");
    var g = pedir(p, "tipo", "PAGINAS", "paginas", "1, 3-5 7 a 9", "assunto", "resto");
    assertThat(g.path("prova").isNull()).isTrue();
    assertThat(g.path("assunto").asString()).isEmpty();
    assertThat(g.path("paginas").asString()).isEqualTo("1, 3-5 7 a 9");
    var prazo = pedir(p, "prazo", HOJE.toString());
    assertThat(prazo.path("prazo").asString()).isEqualTo(HOJE.toString());
  }

  @Test
  void opcoesTrazemSoAsTurmasDaPessoa() {
    var o = p.get(ROTA + "/opcoes").corpo();
    assertThat(o.path("turmas").valueStream().map(t -> t.path("nome").asString()))
        .containsExactly("Canadá");
    assertThat(o.path("turmas").get(0).path("livroId").asLong()).isEqualTo(4);
    assertThat(o.path("livros")).hasSize(20);
    assertThat(o.path("livros").get(0).path("provas")).hasSize(8);
    assertThat(d.get(ROTA + "/opcoes").corpo().path("turmas")).hasSize(2);
    dono.sql("UPDATE turma SET situacao = 'ENCERRADA' WHERE id = ?").param(alheia).update();
    assertThat(d.get(ROTA + "/opcoes").corpo().path("turmas")).hasSize(1);
  }

  /** Duas pessoas do setor abrem o mesmo pedido: só uma assume. */
  @Test
  void soUmaPessoaAssume() throws Exception {
    long id = id(pedir(p));
    try (var e = Executors.newFixedThreadPool(2)) {
      List<Callable<String>> vezes =
          List.of(
              () -> mudar(s, id, "ANDAMENTO", "").codigo(),
              () -> mudar(d, id, "ANDAMENTO", "").codigo());
      List<String> r = new ArrayList<>();
      for (var f : e.invokeAll(vezes)) r.add("" + f.get());
      assertThat(r).containsOnlyOnce("solicitacao_mudou");
    }
    assertThat(contar("passo_solicitacao WHERE acao = 'ANDAMENTO'")).isEqualTo(1);
  }

  @Test
  void quemPedeAoProprioSetorNaoSeAvisa() {
    pessoa(Cargo.SECRETARIA, "colega");
    long id = id(pedir(s));
    assertThat(textos(s)).isEmpty();
    assertThat(textos(como("colega"))).containsExactly("SOLICITACAO_NOVA");
    mudar(s, id, "CONCLUIDA", "");
    assertThat(textos(s)).isEmpty();
    assertThat(avisos(como("colega")).getFirst().path("lida").asBoolean()).isTrue();
  }

  @Test
  void aAuditoriaNaoGuardaOTextoLivre() {
    long id = id(pedir(p, "tipo", "OUTRO", "assunto", "Segredo A", "detalhe", "Segredo B"));
    escrever(p, id, "Segredo C");
    mudar(s, id, "ANDAMENTO", "Segredo D");
    String tudo =
        String.join(
            "",
            dono.sql("SELECT a::text FROM auditoria a WHERE modulo = 'solicitacoes'")
                .query(String.class)
                .list());
    assertThat(tudo).contains("ANDAMENTO").doesNotContain("Segredo");
  }

  @Test
  void aCopiaDosDadosEOAlunoAnonimizado() {
    long ana = aluno("Ana de Souza Reis", minha);
    long id =
        id(pedir(p, "tipo", "OUTRO", "assunto", "Prova da Ana de Souza Reis", "detalhe", "Hoje"));
    escrever(p, id, "Ana de Souza Reis faltou");
    long outro = id(pedir(p));
    var copia =
        d.pedir("POST", "/api/lgpd/exportacao", Map.of("tipo", "equipe", "id", daniel)).corpo();
    var secao =
        copia
            .valueStream()
            .filter(x -> x.path("id").asString().equals("solicitacoes"))
            .findFirst()
            .orElseThrow();
    assertThat(secao.path("linhas").get(0).get(1).asString())
        .isEqualTo("Prova da Ana de Souza Reis · Hoje");
    assertThat(secao.path("linhas").get(1).get(1).asString()).isEqualTo("1-2 · Grampear");

    dono.sql("UPDATE vinculo SET fim = ?, saida = 'INTERRUPCAO' WHERE aluno_id = ?")
        .params(HOJE, ana)
        .update();
    dono.sql("UPDATE aluno SET situacao = 'INATIVO' WHERE id = ?").param(ana).update();
    Resposta r =
        d.pedir(
            "POST",
            "/api/lgpd/anonimizacao",
            Map.of("tipo", "alunos", "id", ana, "senha", SENHA, "palavra", "ANONIMIZAR"));
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);
    var depois = p.get(ROTA + "/" + id).corpo();
    assertThat(depois.path("assunto").asString()).isEqualTo("Prova da Anonimizado");
    assertThat(depois.path("historico").get(1).path("texto").asString())
        .isEqualTo("Anonimizado faltou");
    assertThat(avisos(s).stream().map(n -> n.path("rota").asString()).toList())
        .containsExactly("/solicitacoes/" + outro);
  }
}
