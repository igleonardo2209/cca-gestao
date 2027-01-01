package br.com.cca.gestao.acesso;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class EntradaTest extends ComServidor {
  private static final String DIRECAO = "direcao@teste.local";

  @Test
  void entraEDevolveOQueAsTelasEsperam() {
    Cliente c = navegador();
    var r = c.entrar("  DIRECAO@teste.local ", SENHA);
    assertThat(r.status()).isEqualTo(200);
    assertThat(r.corpo().propertyNames())
        .containsExactlyInAnyOrder(
            "colaboradorId",
            "foto",
            "nome",
            "email",
            "usuario",
            "cargo",
            "permissoes",
            "preferencias",
            "trocarSenha",
            "parametros");
    assertThat(r.corpo().path("permissoes").path("usuarios:ver").asString()).isEqualTo("TODOS");
    assertThat(r.corpo().path("trocarSenha").isNull()).isTrue();
    assertThat(c.get("/api/sessao").corpo()).isEqualTo(r.corpo());
  }

  @Test
  void oCookieNaoPodeSerLidoNemGuardadoNoBanco() {
    Cliente c = navegador();
    var r = c.entrar(DIRECAO, SENHA);
    String cookie =
        r.http().headers().allValues("Set-Cookie").stream()
            .filter(x -> x.startsWith("__Host-cca="))
            .findFirst()
            .orElseThrow();
    assertThat(cookie)
        .contains("HttpOnly", "Secure", "SameSite=Lax", "Path=/")
        .doesNotContain("Domain");
    String valor = c.cookies.get("__Host-cca");
    assertThat(contar("sessao WHERE token_hash = ?", valor)).isZero();
    assertThat(contar("sessao")).isEqualTo(1);
  }

  @Test
  void contaInexistenteBloqueadaOuSenhaErradaTemAMesmaResposta() {
    dono.sql("UPDATE usuario SET bloqueado = true WHERE cargo = 'SECRETARIA'").update();
    Cliente c = navegador();
    var errada = c.entrar(DIRECAO, "outra-senha-qualquer");
    var ninguem = c.entrar("ninguem@teste.local", SENHA);
    var bloqueada = c.entrar("secretaria@teste.local", SENHA);
    for (var r : new Cliente.Resposta[] {errada, ninguem, bloqueada}) {
      assertThat(r.status()).isEqualTo(401);
      assertThat(r.codigo()).isEqualTo("credenciais");
      assertThat(r.corpo().propertyNames())
          .containsExactlyInAnyOrder("status", "codigo", "correlacao");
    }
  }

  @Test
  void bloqueiaNaQuintaVezEAvisa() {
    Cliente dentro = como(Cargo.SECRETARIA);
    Cliente c = navegador();
    for (int i = 0; i < 5; i++) c.entrar("secretaria@teste.local", "errada-errada");
    assertThat(c.entrar("secretaria@teste.local", SENHA).codigo()).isEqualTo("credenciais");
    assertThat(dentro.get("/api/sessao").status()).isEqualTo(401);
    assertThat(contar("alerta_seguranca WHERE tipo = 'CONTA_BLOQUEADA'")).isEqualTo(1);
    assertThat(contar("auditoria WHERE campos::text LIKE '%bloqueado%'")).isEqualTo(1);
  }

  @Test
  void tentativasAoMesmoTempoNaoEscapamDaContagem() throws Exception {
    Cliente c = navegador();
    try (var fila = Executors.newFixedThreadPool(8)) {
      var todas =
          fila.invokeAll(
              IntStream.range(0, 16)
                  .<java.util.concurrent.Callable<Integer>>mapToObj(
                      i -> () -> c.entrar(DIRECAO, "errada-errada").status())
                  .toList());
      int limitadas = 0;
      for (var f : todas) if (f.get() == 429) limitadas++;
      assertThat(limitadas).isEqualTo(6);
    }
    assertThat(
            dono.sql("SELECT tentativas FROM usuario WHERE cargo = 'DIRECAO'")
                .query(Integer.class)
                .single())
        .isEqualTo(5);
  }

  @Test
  void quemTestaUmaSenhaEmMuitasContasEBarrado() {
    Cliente c = navegador();
    for (int i = 0; i < 10; i++)
      assertThat(c.entrar("p" + i + "@teste.local", SENHA).status()).isEqualTo(401);
    assertThat(c.entrar(DIRECAO, SENHA).codigo()).isEqualTo("muitas_tentativas");
    // Outro aparelho da mesma rede continua entrando.
    assertThat(navegador("Chrome Windows").entrar(DIRECAO, SENHA).status()).isEqualTo(200);
    assertThat(contar("alerta_seguranca WHERE tipo = 'RAJADA_LOGIN'")).isEqualTo(1);
  }

  @Test
  void trocarDeAparelhoNaoEscapaDoLimiteDaRede() {
    String[] agentes = {"Chrome Windows", "Firefox Linux", "Safari Mac", "Edg Android"};
    int barradas = 0;
    for (int i = 0; i < 36; i++)
      if (navegador(agentes[i % 4]).entrar("p" + i + "@teste.local", SENHA).status() == 429)
        barradas++;
    assertThat(barradas).isEqualTo(6);
  }

  @Test
  void contaDesativadaNaoEntra() {
    dono.sql("UPDATE usuario SET ativo = false WHERE cargo = 'PROFESSOR'").update();
    assertThat(navegador().entrar("professor@teste.local", SENHA).codigo())
        .isEqualTo("conta_desativada");
  }

  @Test
  void pedidoForjadoDeOutroSiteERecusado() {
    Cliente c = como(Cargo.DIRECAO);
    c.mandarCsrf = false;
    assertThat(c.pedir("DELETE", "/api/sessao", null).status()).isEqualTo(403);
    assertThat(c.entrar(DIRECAO, SENHA).codigo()).isEqualTo("pagina_antiga");
    c.mandarCsrf = true;
    assertThat(c.pedir("DELETE", "/api/sessao", null).status()).isEqualTo(204);
    assertThat(c.get("/api/sessao").status()).isEqualTo(401);
  }

  /** Trocar a cada pedido faria uma gravação falhar ao acaso, com outra consulta em andamento. */
  @Test
  void oCodigoContraPedidosForjadosSoMudaNaEntrada() {
    Cliente c = navegador();
    String antes = c.cookies.get("XSRF-TOKEN");
    assertThat(c.entrar(DIRECAO, SENHA).status()).isEqualTo(200);
    String dentro = c.cookies.get("XSRF-TOKEN");
    assertThat(dentro).isNotNull().isNotEqualTo(antes);
    for (String rota : new String[] {"/api/sessao", "/api/notificacoes", "/api/painel"}) {
      var r = c.get(rota);
      assertThat(r.status()).as(rota).isEqualTo(200);
      assertThat(r.http().headers().allValues("Set-Cookie")).as(rota).isEmpty();
    }
    assertThat(c.cookies).containsEntry("XSRF-TOKEN", dentro);
  }

  @Test
  void quemPerdeuOsCookiesEntraNaSegundaTentativa() {
    Cliente c = navegador();
    c.cookies.clear();
    assertThat(c.entrar(DIRECAO, SENHA).codigo()).isEqualTo("pagina_antiga");
    assertThat(c.entrar(DIRECAO, SENHA).status()).isEqualTo(200);
  }

  @Test
  void corpoInvalidoNaoDerrubaNemExplica() {
    Cliente c = navegador();
    for (String corpo :
        new String[] {
          "{}",
          "[]",
          "null",
          "{\"email\":1",
          "{\"email\":null,\"senha\":null}",
          "{\"email\":\"a\",\"senha\":\"b\",\"extra\":1}",
          "{\"email\":\"a\",\"senha\":\"" + "x".repeat(200) + "\"}"
        }) {
      var r = c.pedir("POST", "/api/sessao", corpo);
      assertThat(r.status()).as(corpo).isEqualTo(400);
      assertThat(r.corpo().propertyNames())
          .containsExactlyInAnyOrder("status", "codigo", "correlacao");
    }
  }

  @Test
  void cabecalhosDeProtecaoVaoEmTodaResposta() {
    var h = navegador().get("/api/sessao").http().headers();
    assertThat(h.firstValue("Content-Security-Policy"))
        .hasValueSatisfying(v -> assertThat(v).contains("default-src 'none'"));
    assertThat(h.firstValue("X-Content-Type-Options")).hasValue("nosniff");
    assertThat(h.firstValue("Cache-Control"))
        .hasValueSatisfying(v -> assertThat(v).contains("no-store"));
    assertThat(h.firstValue("Access-Control-Allow-Origin")).isEmpty();
    assertThat(h.firstValue("Server")).isEmpty();
  }

  @Test
  void preferenciasSaoConferidas() {
    Cliente c = como(Cargo.PROFESSOR);
    var boas =
        Map.of(
            "idioma",
            "en",
            "tema",
            "escuro",
            "tamanhoTexto",
            112,
            "menuRecolhido",
            true,
            "tutorialVisto",
            true);
    assertThat(c.pedir("PUT", "/api/conta/preferencias", boas).status()).isEqualTo(204);
    assertThat(c.get("/api/sessao").corpo().path("preferencias").path("idioma").asString())
        .isEqualTo("en");
    // Quem nunca escolheu fica com o som ligado; desligar vale até entrar de novo (D92).
    assertThat(c.get("/api/sessao").corpo().path("preferencias").path("somSolicitacoes").isNull())
        .isTrue();
    var semSom = new HashMap<String, Object>(boas);
    semSom.put("somSolicitacoes", false);
    assertThat(c.pedir("PUT", "/api/conta/preferencias", semSom).status()).isEqualTo(204);
    assertThat(
            c.get("/api/sessao")
                .corpo()
                .path("preferencias")
                .path("somSolicitacoes")
                .asBoolean(true))
        .isFalse();
    var ruins =
        Map.of(
            "idioma",
            "en",
            "tema",
            "escuro",
            "tamanhoTexto",
            900,
            "menuRecolhido",
            true,
            "tutorialVisto",
            true);
    assertThat(c.pedir("PUT", "/api/conta/preferencias", ruins).status()).isEqualTo(400);
  }

  @Test
  void oBloqueioTerminaSozinhoDepoisDoTempo() {
    String conta = "secretaria@teste.local";
    Cliente c = navegador();
    for (int i = 0; i < 5; i++) c.entrar(conta, "errada-errada");
    Cliente dona = navegador("Chrome Windows");
    assertThat(dona.entrar(conta, SENHA).codigo()).isEqualTo("credenciais");
    assertThat(
            contar(
                "usuario WHERE bloqueado AND bloqueado_ate BETWEEN now() + interval '14 minutes'"
                    + " AND now() + interval '15 minutes'"))
        .isEqualTo(1);
    dono.sql("UPDATE usuario SET bloqueado_ate = now() - interval '1 second' WHERE bloqueado")
        .update();
    // Um erro depois do tempo é o primeiro de novo, e não um bloqueio na hora.
    assertThat(dona.entrar(conta, "errada-errada").codigo()).isEqualTo("credenciais");
    assertThat(contar("usuario WHERE NOT bloqueado AND tentativas = 1")).isEqualTo(1);
    assertThat(dona.entrar(conta, SENHA).status()).isEqualTo(200);
    assertThat(contar("usuario WHERE bloqueado OR bloqueado_ate IS NOT NULL")).isZero();
  }
}
