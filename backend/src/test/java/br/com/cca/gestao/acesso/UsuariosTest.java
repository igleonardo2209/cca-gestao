package br.com.cca.gestao.acesso;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;

class UsuariosTest extends ComServidor {
  private String de(Cargo c, String resto) {
    return "/api/usuarios/" + ids.get(c) + resto;
  }

  @Test
  void criaOAcessoComSenhaQueSoApareceUmaVez() {
    long id = semAcesso("Ana Teste", "FUNCIONARIO", "SECRETARIA");
    Cliente c = como(Cargo.DIRECAO);
    var livres = c.get("/api/usuarios/disponiveis").corpo();
    assertThat(livres).hasSize(1);
    assertThat(livres.get(0).path("cargo").asString()).isEqualTo("SECRETARIA");
    var novo = Map.of("colaboradorId", id, "email", " Ana@Teste.local ", "cargo", "SECRETARIA");
    var r = c.pedir("POST", "/api/usuarios", novo);
    assertThat(r.status()).isEqualTo(200);
    String senha = r.corpo().path("senha").asString();
    assertThat(senha).matches("([a-z2-9]{4}-){2}[a-z2-9]{4}");
    assertThat(r.corpo().path("usuario").path("movimentos")).hasSize(1);
    assertThat(c.get("/api/usuarios/" + id).http().body()).doesNotContain(senha);
    Cliente ana = navegador();
    assertThat(ana.entrar("ana@teste.local", senha).corpo().path("trocarSenha").asString())
        .isEqualTo("PROVISORIA");
    assertThat(c.pedir("POST", "/api/usuarios", novo).status()).isEqualTo(400);
  }

  @Test
  void conferencias() {
    Cliente c = como(Cargo.DIRECAO);
    var repetido = Map.of("email", "direcao@teste.local", "cargo", "SECRETARIA");
    assertThat(c.pedir("PUT", de(Cargo.SECRETARIA, ""), repetido).codigo())
        .isEqualTo("email_em_uso");
    var professor = Map.of("email", "secretaria@teste.local", "cargo", "PROFESSOR");
    assertThat(c.pedir("PUT", de(Cargo.SECRETARIA, ""), professor).codigo())
        .isEqualTo("cargo_exige_professor");
    var ruim = Map.of("email", "sem-arroba", "cargo", "SECRETARIA");
    assertThat(c.pedir("PUT", de(Cargo.SECRETARIA, ""), ruim).status()).isEqualTo(400);
    var inventado = Map.of("email", "a@b.co", "cargo", "DONO");
    assertThat(c.pedir("PUT", de(Cargo.SECRETARIA, ""), inventado).status()).isEqualTo(400);
    assertThat(c.get("/api/usuarios/99999").status()).isEqualTo(404);
    assertThat(c.get("/api/usuarios/abc").status()).isEqualTo(400);
    assertThat(c.pedir("POST", de(Cargo.SECRETARIA, "/desbloqueio"), "{}").codigo())
        .isEqualTo("conta_nao_bloqueada");
  }

  @Test
  void aDirecaoNaoMexeNoProprioAcesso() {
    Cliente c = como(Cargo.DIRECAO);
    var cargo = Map.of("email", "direcao@teste.local", "cargo", "SECRETARIA");
    assertThat(c.pedir("PUT", de(Cargo.DIRECAO, ""), cargo).codigo()).isEqualTo("proprio_acesso");
    assertThat(c.pedir("POST", de(Cargo.DIRECAO, "/senha"), "{}").codigo())
        .isEqualTo("proprio_acesso");
    assertThat(c.pedir("PUT", de(Cargo.DIRECAO, "/situacao"), Map.of("ativo", false)).codigo())
        .isEqualTo("proprio_acesso");
    assertThat(c.pedir("DELETE", de(Cargo.DIRECAO, "/dois-fatores"), null).codigo())
        .isEqualTo("proprio_acesso");
    var email = Map.of("email", "nova@teste.local", "cargo", "DIRECAO");
    assertThat(c.pedir("PUT", de(Cargo.DIRECAO, ""), email).status()).isEqualTo(200);
  }

  @Test
  void duasPessoasDaDirecaoNaoSeRetiramAoMesmoTempo() throws Exception {
    long outra = pessoa(Cargo.DIRECAO, "diretora");
    Cliente a = como(Cargo.DIRECAO);
    Cliente b = como("diretora");
    try (var fila = Executors.newFixedThreadPool(2)) {
      var x =
          fila.submit(
              () -> a.pedir("PUT", "/api/usuarios/" + outra + "/situacao", Map.of("ativo", false)));
      var y =
          fila.submit(() -> b.pedir("PUT", de(Cargo.DIRECAO, "/situacao"), Map.of("ativo", false)));
      x.get();
      y.get();
    }
    assertThat(contar("usuario WHERE cargo = 'DIRECAO' AND ativo")).isEqualTo(1);
  }

  @Test
  void mudarCargoOuDesativarDerrubaNaHora() {
    Cliente c = como(Cargo.DIRECAO);
    Cliente s = como(Cargo.SECRETARIA);
    c.pedir(
        "PUT",
        de(Cargo.SECRETARIA, ""),
        Map.of("email", "secretaria@teste.local", "cargo", "COORDENACAO"));
    assertThat(s.get("/api/sessao").status()).isEqualTo(401);
    Cliente p = como(Cargo.PROFESSOR);
    c.pedir("PUT", de(Cargo.PROFESSOR, "/situacao"), Map.of("ativo", false));
    assertThat(p.get("/api/sessao").status()).isEqualTo(401);
    dono.sql("UPDATE colaborador SET ativo = false WHERE id = ?")
        .param(ids.get(Cargo.PROFESSOR))
        .update();
    assertThat(c.pedir("PUT", de(Cargo.PROFESSOR, "/situacao"), Map.of("ativo", true)).codigo())
        .isEqualTo("pessoa_desligada");
  }

  @Test
  void senhaNovaDesbloqueia() {
    dono.sql("UPDATE usuario SET bloqueado = true, tentativas = 5 WHERE cargo = 'SECRETARIA'")
        .update();
    Cliente c = como(Cargo.DIRECAO);
    assertThat(c.get(de(Cargo.SECRETARIA, "")).corpo().path("situacao").asString())
        .isEqualTo("BLOQUEADO");
    var r = c.pedir("POST", de(Cargo.SECRETARIA, "/senha"), "{}").corpo();
    assertThat(r.path("usuario").path("situacao").asString()).isEqualTo("ATIVO");
    assertThat(navegador().entrar("secretaria@teste.local", r.path("senha").asString()).status())
        .isEqualTo(200);
  }

  @Test
  void permissaoRetiradaValeNoPedidoSeguinteEFicaNoHistorico() {
    Cliente c = como(Cargo.DIRECAO);
    Cliente s = como(Cargo.SECRETARIA);
    var atual = c.get("/api/permissoes/SECRETARIA").corpo();
    assertThat(atual.path("permissoes")).isEqualTo(atual.path("padrao").path("permissoes"));
    var r =
        c.pedir(
            "PUT",
            "/api/permissoes/SECRETARIA",
            Map.of("alcance", "TODOS", "permissoes", List.of("alunos:ver")));
    try {
      assertThat(r.status()).isEqualTo(200);
      assertThat(r.corpo().path("pessoas").asInt()).isEqualTo(1);
      assertThat(r.corpo().path("historico").get(0).path("por").asString()).isEqualTo("direcao");
      assertThat(r.corpo().path("historico").get(0).path("mudancas").toString())
          .contains("{\"campo\":\"permissoes.alunos:editar\",\"de\":true,\"para\":false}");
      assertThat(s.get("/api/sessao").corpo().path("permissoes").propertyNames())
          .containsExactlyInAnyOrder("dashboard:ver", "alunos:ver");
    } finally {
      c.pedir(
          "PUT",
          "/api/permissoes/SECRETARIA",
          Map.of("alcance", "TODOS", "permissoes", atual.path("permissoes")));
    }
  }

  @Test
  void oQueESoDaDirecaoNaoSeDaANinguem() {
    Cliente c = como(Cargo.DIRECAO);
    for (String p : List.of("usuarios:ver", "seguranca:ver", "chamada:aprovar"))
      assertThat(
              c.pedir(
                      "PUT",
                      "/api/permissoes/SECRETARIA",
                      Map.of("alcance", "TODOS", "permissoes", List.of(p)))
                  .codigo())
          .isEqualTo("permissao_exclusiva");
    assertThat(
            c.pedir(
                    "PUT",
                    "/api/permissoes/PROFESSOR",
                    Map.of("alcance", "PROPRIAS_TURMAS", "permissoes", List.of("documentos:ver")))
                .status())
        .isEqualTo(400);
    assertThat(
            c.pedir(
                    "PUT",
                    "/api/permissoes/PROFESSOR",
                    Map.of("alcance", "TODOS", "permissoes", List.of("notas:lancar")))
                .status())
        .isEqualTo(400);
    assertThat(c.get("/api/permissoes/DIRECAO").status()).isEqualTo(404);
  }

  @Test
  void aConfiguracaoInicialEAMesmaDasTelas() throws Exception {
    var telas =
        Cliente.JSON.readTree(
            java.nio.file.Files.readString(
                java.nio.file.Path.of("src/test/resources/permissoes-das-telas.json")));
    Cliente c = como(Cargo.DIRECAO);
    for (Cargo cargo : Cargo.values()) {
      var r = c.get("/api/permissoes/" + cargo);
      if (!cargo.editavel()) {
        assertThat(r.status()).as(cargo.name()).isEqualTo(404);
        continue;
      }
      var esperado = telas.path("padrao").path(cargo.name());
      assertThat(r.corpo().path("padrao")).as(cargo.name()).isEqualTo(esperado);
      assertThat(r.corpo().path("permissoes")).isEqualTo(esperado.path("permissoes"));
      assertThat(r.corpo().path("alcance")).isEqualTo(esperado.path("alcance"));
    }
  }

  @Test
  void aTvSoAlcancaATelaDelaENaoVence() {
    Cliente c = como(Cargo.DIRECAO);
    var novo = Map.of("nome", " TV da recepção ", "email", " RecepcaoCCA ");
    var r = c.pedir("POST", "/api/usuarios/tv", novo);
    assertThat(r.status()).isEqualTo(200);
    var u = r.corpo().path("usuario");
    assertThat(u.path("nome").asString()).isEqualTo("TV da recepção");
    assertThat(u.path("email").asString()).isEqualTo("recepcaocca");
    assertThat(u.path("tipo").isNull()).isTrue();
    assertThat(u.path("provisoria").asBoolean()).isFalse();
    assertThat(c.pedir("POST", "/api/usuarios/tv", novo).codigo()).isEqualTo("usuario_em_uso");
    assertThat(
            c.pedir("POST", "/api/usuarios/tv", Map.of("nome", "TV", "email", "a@b.co")).status())
        .isEqualTo(400);

    Cliente tv = navegador();
    var entrou = tv.entrar("recepcaocca", r.corpo().path("senha").asString());
    assertThat(entrou.corpo().path("permissoes").propertyNames()).containsExactly("tv:exibir");
    assertThat(entrou.corpo().path("trocarSenha").isNull()).isTrue();
    assertThat(entrou.http().headers().allValues("Set-Cookie").toString()).contains("Max-Age=1555");
    assertThat(tv.get("/api/conta/seguranca").codigo()).isEqualTo("sem_permissao");
    dono.sql(
            "UPDATE sessao SET inicio = now() - interval '100 days', ultimo_uso = now() - interval"
                + " '20 days' WHERE usuario_id = (SELECT max(id) FROM usuario)")
        .update();
    dono.sql("UPDATE usuario SET senha_desde = now() - interval '2 years'").update();
    assertThat(tv.get("/api/sessao").status()).isEqualTo(200);
    dono.sql(
            "UPDATE sessao SET ultimo_uso = now() - interval '31 days' WHERE usuario_id = (SELECT"
                + " max(id) FROM usuario)")
        .update();
    assertThat(tv.get("/api/sessao").status()).isEqualTo(401);
  }

  @Test
  void aTvNaoViraPessoaNemOContrario() {
    Cliente c = como(Cargo.DIRECAO);
    var pessoa = Map.of("email", "secretaria@teste.local", "cargo", "PAINEL");
    assertThat(c.pedir("PUT", de(Cargo.SECRETARIA, ""), pessoa).status()).isEqualTo(400);
    var tv = Map.of("email", "painel", "cargo", "SECRETARIA");
    assertThat(c.pedir("PUT", de(Cargo.PAINEL, ""), tv).status()).isEqualTo(400);
    var usuario = Map.of("email", "painel-novo", "cargo", "PAINEL");
    assertThat(c.pedir("PUT", de(Cargo.PAINEL, ""), usuario).status()).isEqualTo(200);
    long id = semAcesso("Sem Conta", "FUNCIONARIO", "SECRETARIA");
    var criar = Map.of("colaboradorId", id, "email", "outra-tv", "cargo", "PAINEL");
    assertThat(c.pedir("POST", "/api/usuarios", criar).status()).isEqualTo(400);
    assertThat(c.get("/api/usuarios/disponiveis").corpo()).hasSize(1);
  }

  @Test
  void quemCoordenaEDaAulaPrecisaDaFichaDeProfessor() {
    Cliente c = como(Cargo.DIRECAO);
    var d = Map.of("email", "secretaria@teste.local", "cargo", "COORDENACAO_PROFESSOR");
    assertThat(c.pedir("PUT", de(Cargo.SECRETARIA, ""), d).codigo())
        .isEqualTo("cargo_exige_professor");
    var p = Map.of("email", "professor@teste.local", "cargo", "COORDENACAO_PROFESSOR");
    assertThat(c.pedir("PUT", de(Cargo.PROFESSOR, ""), p).status()).isEqualTo(200);
  }
}
