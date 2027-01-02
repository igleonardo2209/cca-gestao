package br.com.cca.gestao.acesso;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.cca.gestao.acesso.aplicacao.AcessoDoServidor;
import br.com.cca.gestao.acesso.infra.Sessoes;
import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.Autenticado;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.Permissoes;
import br.com.cca.gestao.compartilhado.seguranca.Publico;
import jakarta.persistence.EntityManagerFactory;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.dao.DataAccessException;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/** O que não pode deixar de valer, em todas as rotas e em todas as tabelas. */
@ExtendWith(OutputCaptureExtension.class)
class SegurancaTest extends ComServidor {
  @Autowired
  @Qualifier("requestMappingHandlerMapping")
  private RequestMappingHandlerMapping rotas;

  @Autowired private EntityManagerFactory entidades;
  @Autowired private AcessoDoServidor servidor;
  @Autowired private Sessoes sessoes;
  @Autowired private ApplicationRunner comandos;

  private record Rota(String metodo, String caminho, Exige exige, boolean publica) {}

  private List<Rota> todas() {
    List<Rota> l = new ArrayList<>();
    // O administrador tem todas: permissão fora daqui está escrita errado.
    var existentes = Permissoes.expandir(Cargo.ADMINISTRADOR, Alcance.TODOS, List.of());
    rotas
        .getHandlerMethods()
        .forEach((info, alvo) -> {
          Exige exige = alvo.getMethodAnnotation(Exige.class);
          boolean publica = alvo.hasMethodAnnotation(Publico.class);
          int marcas =
              (exige == null ? 0 : 1)
                  + (publica ? 1 : 0)
                  + (alvo.hasMethodAnnotation(Autenticado.class) ? 1 : 0);
          assertThat(marcas).as("uma marca de acesso em " + alvo).isEqualTo(1);
          if (exige != null) assertThat(existentes).as(alvo.toString()).containsKey(exige.value());
          for (String c : info.getPatternValues())
            for (var m : info.getMethodsCondition().getMethods())
              l.add(new Rota(m.name(), c, exige, publica));
        });
    return l;
  }

  @Test
  void rotasPublicasSaoSoAsDaEntrada() {
    assertThat(todas().stream().filter(Rota::publica).map(r -> r.metodo + " " + r.caminho))
        .containsExactlyInAnyOrder("POST /api/sessao", "POST /api/sessao/codigo");
  }

  @Test
  void semEntrarNenhumaRotaAtende() {
    Cliente c = navegador();
    for (Rota r : todas())
      if (!r.publica)
        assertThat(c.pedir(r.metodo, exemplo(r), null).status()).as(r.toString()).isEqualTo(401);
    assertThat(c.get("/api/nao-existe").status()).isEqualTo(401);
    assertThat(c.get("/actuator/env").status()).isEqualTo(401);
    assertThat(c.get("/actuator/health").http().body()).isEqualTo("{\"status\":\"UP\"}");
  }

  /** Vazio no corpo: a permissão é conferida antes de olhar o que foi enviado. */
  @Test
  void cadaCargoSoAlcancaOQueLheCabe() {
    for (Cargo cargo : Cargo.values()) {
      Cliente c = como(cargo);
      var minhas = c.get("/api/sessao").corpo().path("permissoes");
      for (Rota r : todas()) {
        if (r.exige == null) continue;
        var resposta = c.pedir(r.metodo, exemplo(r), null);
        String alcance = minhas.path(r.exige.value()).asString("");
        boolean naTv = r.exige.naTv() && cargo == Cargo.PAINEL;
        if (naTv || (r.exige.todasTurmas() ? "TODOS".equals(alcance) : !alcance.isEmpty()))
          assertThat(resposta.status()).as(cargo + " " + r).isNotIn(401, 403);
        else assertThat(resposta.codigo()).as(cargo + " " + r).isEqualTo("sem_permissao");
      }
    }
    assertThat(contar("alerta_seguranca WHERE tipo = 'ACESSOS_NEGADOS'")).isEqualTo(5);
  }

  private static String exemplo(Rota r) {
    return r.caminho.replace("{cargo}", "SECRETARIA").replaceAll("\\{\\w+}", "987654");
  }

  @Test
  void todaEntidadeEAuditadaOuDizPorQueNao() {
    for (var e : entidades.getMetamodel().getEntities()) {
      Class<?> c = e.getJavaType();
      assertThat(
              Auditavel.class.isAssignableFrom(c) || c.isAnnotationPresent(ForaDaAuditoria.class))
          .as(c.getName())
          .isTrue();
    }
  }

  @Test
  void aAuditoriaMostraQuemMudouSemExporOConteudo() {
    Cliente c = como(Cargo.DIRECAO);
    long id = ids.get(Cargo.SECRETARIA);
    c.pedir(
        "PUT",
        "/api/usuarios/" + id,
        Map.of("email", "recepcao@teste.local", "usuario", "", "cargo", "SECRETARIA"));
    c.pedir("POST", "/api/usuarios/" + id + "/senha", Map.of("senha", SENHA));
    var l = c.get("/api/seguranca/auditoria").corpo();
    assertThat(l).hasSize(2);
    var senha = l.get(0);
    assertThat(senha.path("por").asString()).isEqualTo("direcao");
    assertThat(senha.path("registro").asString()).startsWith("secretaria (T");
    assertThat(senha.path("campos").toString())
        .contains("{\"de\":null,\"para\":null,\"campo\":\"senha\",\"oculto\":true}");
    assertThat(l.get(1).path("campos").toString())
        .contains("s•••@teste.local", "r•••@teste.local")
        .doesNotContain("recepcao", "secretaria@");
    assertThat(contar("auditoria WHERE correlacao IS NULL OR ip IS NULL")).isZero();
  }

  @Test
  void seAMudancaFalhaAAuditoriaNaoFica() {
    Cliente c = como(Cargo.DIRECAO);
    long antes = contar("auditoria");
    c.pedir(
        "PUT",
        "/api/usuarios/" + ids.get(Cargo.SECRETARIA),
        Map.of(
            "email", "direcao@teste.local", "usuario", "", "cargo", "COORDENACAO", "senha", SENHA));
    assertThat(contar("auditoria")).isEqualTo(antes);
    assertThat(contar("usuario WHERE cargo = 'COORDENACAO'")).isEqualTo(1);
  }

  @Test
  void aAplicacaoNaoReescreveOHistoricoNemMudaAEstrutura() {
    como(Cargo.DIRECAO);
    for (String sql :
        List.of(
            "UPDATE auditoria SET acao = 'CRIOU'",
            "DELETE FROM auditoria",
            "TRUNCATE auditoria",
            "UPDATE acesso_log SET evento = 'x'",
            "DELETE FROM acesso_log",
            "DELETE FROM perfil",
            "DROP TABLE usuario",
            "CREATE TABLE x (a int)",
            "ALTER TABLE auditoria DISABLE TRIGGER ALL",
            "SELECT * FROM flyway_schema_history"))
      assertThatThrownBy(() -> app.sql(sql).update())
          .as(sql)
          .isInstanceOf(DataAccessException.class);
    assertThatThrownBy(
            () -> comoDono("DELETE FROM acesso_log; UPDATE auditoria SET acao = 'CRIOU'"))
        .isInstanceOf(DataAccessException.class);
  }

  private void comoDono(String sql) {
    dono.sql(sql).update();
  }

  @Test
  void alertaTratadoGuardaQuemEConclusao() {
    Cliente s = como(Cargo.SECRETARIA);
    for (int i = 0; i < 6; i++) s.get("/api/usuarios");
    Cliente c = como(Cargo.DIRECAO);
    var painel = c.get("/api/seguranca").corpo();
    assertThat(painel.path("alertas")).hasSize(1);
    assertThat(painel.path("usuarios").asInt()).isEqualTo(6);
    assertThat(painel.path("sessoes").asInt()).isEqualTo(2);
    String rota = "/api/seguranca/alertas/" + painel.path("alertas").get(0).path("id").asLong();
    assertThat(c.pedir("PUT", rota, Map.of("conclusao", "  ")).status()).isEqualTo(400);
    assertThat(
            c.pedir("PUT", rota, Map.of("conclusao", "Era teste"))
                .corpo()
                .path("tratado")
                .path("por")
                .asString())
        .isEqualTo("direcao");
    assertThat(c.pedir("PUT", rota, Map.of("conclusao", "De novo")).codigo())
        .isEqualTo("alerta_tratado");
  }

  @Test
  void aDirecaoEncerraASessaoDeOutraPessoa() {
    Cliente p = como(Cargo.PROFESSOR);
    Cliente c = como(Cargo.DIRECAO);
    var l = c.get("/api/seguranca/sessoes").corpo();
    assertThat(l.get(0).path("atual").asBoolean()).isTrue();
    assertThat(
            c.pedir("DELETE", "/api/seguranca/sessoes/" + l.get(1).path("id").asLong(), null)
                .corpo())
        .hasSize(1);
    assertThat(p.get("/api/sessao").status()).isEqualTo(401);
    assertThat(c.get("/api/seguranca/acessos").corpo().toString())
        .contains("SESSAO_ENCERRADA")
        .contains("Safari · iPhone");
  }

  @Test
  void aLimpezaEncerraAsVencidas() {
    como(Cargo.PROFESSOR);
    Cliente viva = como(Cargo.DIRECAO);
    dono.sql(
            "UPDATE sessao SET ultimo_uso = now() - interval '2 hours' WHERE id = (SELECT min(id)"
                + " FROM sessao)")
        .update();
    sessoes.limparVencidas();
    assertThat(contar("sessao")).isEqualTo(1);
    assertThat(viva.get("/api/sessao").status()).isEqualTo(200);
  }

  @Test
  void oRegistroDoSistemaNaoTemDadoPessoalNemSenha(CapturedOutput saida) {
    long id = semAcesso("Fulana Sigilosa", "FUNCIONARIO", "SECRETARIA");
    Cliente c = como(Cargo.DIRECAO);
    var r =
        c.pedir(
            "POST",
            "/api/usuarios",
            Map.of(
                "colaboradorId",
                id,
                "email",
                "fulana.sigilosa@teste.local",
                "usuario",
                "fulana.sigilosa",
                "cargo",
                "SECRETARIA",
                "senha",
                SENHA));
    String senha = r.corpo().path("senha").asString();
    for (int i = 0; i < 5; i++)
      navegador().entrar("fulana.sigilosa@teste.local", "senha-digitada-errada");
    // Falha inesperada de verdade: o banco recusa e a mensagem dele citaria o e-mail.
    dono.sql(
            "ALTER TABLE usuario ADD CONSTRAINT quebra CHECK (email <>"
                + " 'segredo.vazado@teste.local')")
        .update();
    try {
      var falha =
          c.pedir(
              "PUT",
              "/api/usuarios/" + ids.get(Cargo.PROFESSOR),
              Map.of("email", "segredo.vazado@teste.local", "usuario", "", "cargo", "PROFESSOR"));
      assertThat(falha.status()).isEqualTo(409);
      assertThat(falha.http().body()).doesNotContain("quebra", "usuario", "SQL");
      assertThat(saida.getAll())
          .contains("Conflito ao gravar", "ALERTA_SEGURANCA tipo=CONTA_BLOQUEADA");
    } finally {
      dono.sql("ALTER TABLE usuario DROP CONSTRAINT quebra").update();
    }
    assertThat(saida.getAll())
        .doesNotContainIgnoringCase("sigilosa")
        .doesNotContain(
            "segredo.vazado", senha, "senha-digitada-errada", SENHA, c.cookies.get("__Host-cca"));
  }

  @Test
  void oServidorCriaELiberaADirecao() {
    assertThatThrownBy(() -> servidor.criarDirecao("Outra", "outra@teste.local"))
        .isInstanceOf(IllegalArgumentException.class);
    dono.sql("UPDATE usuario SET bloqueado = true, ativo = false WHERE cargo = 'DIRECAO'").update();
    String senha = servidor.liberarDirecao("DIRECAO@teste.local");
    assertThat(
            navegador().entrar("direcao@teste.local", senha).corpo().path("trocarSenha").asString())
        .isEqualTo("PROVISORIA");
    assertThatThrownBy(() -> servidor.liberarDirecao("secretaria@teste.local"))
        .isInstanceOf(IllegalArgumentException.class);
    dono.sql(
            "SET session_replication_role = replica; TRUNCATE usuario, colaborador CASCADE; RESET"
                + " session_replication_role")
        .update();
    String primeira = servidor.criarDirecao("Primeira Direção", "primeira@teste.local");
    assertThat(navegador().entrar("primeira@teste.local", primeira).status()).isEqualTo(200);
    assertThat(new TreeSet<>(dono.sql("SELECT aparelho FROM auditoria").query(String.class).list()))
        .contains("Servidor");
  }

  @Test
  void oComandoRecusaNomeCorrompidoPeloTerminal() {
    for (String[] args :
        new String[][] {
          {"criar-direcao", "--nome=Dire\uFFFD\uFFFDo", "--email=a@b.co"},
          {"criar-direcao", "--email=a@b.co"},
          {"outro"}
        })
      assertThatThrownBy(() -> comandos.run(new DefaultApplicationArguments(args)))
          .isInstanceOf(IllegalArgumentException.class);
    assertThat(contar("usuario")).isEqualTo(6);
  }

  @Test
  void oAcessoNegadoDizOQueFoiTentadoSemDizerDeQuem() {
    Cliente s = como(Cargo.SECRETARIA);
    s.get("/api/usuarios/" + ids.get(Cargo.DIRECAO));
    var l = como(Cargo.DIRECAO).get("/api/seguranca/acessos").corpo();
    var negado = l.valueStream().filter(x -> x.path("evento").asString().equals("NEGADO")).toList();
    assertThat(negado).hasSize(1);
    assertThat(negado.getFirst().path("rota").asString()).isEqualTo("GET /api/usuarios/{id}");
    assertThat(contar("acesso_log WHERE evento <> 'NEGADO' AND rota IS NOT NULL")).isZero();
  }
}
