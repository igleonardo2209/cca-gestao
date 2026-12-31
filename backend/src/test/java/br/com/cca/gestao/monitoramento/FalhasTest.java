package br.com.cca.gestao.monitoramento;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.erro.FalhaInterna;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.ProblemaNoBackup;
import br.com.cca.gestao.monitoramento.aplicacao.Falhas;
import br.com.cca.gestao.monitoramento.dominio.Causa;
import java.io.IOException;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.transaction.CannotCreateTransactionException;
import tools.jackson.databind.JsonNode;

class FalhasTest extends ComServidor {
  private static final String ROTA = "/api/falhas";

  @Autowired private ApplicationEventPublisher eventos;
  @Autowired private Falhas falhas;

  @BeforeEach
  void semSobras() {
    falhas.gravar();
    dono.sql("DELETE FROM falha_do_sistema").update();
  }

  private void quebrar(Throwable e, String onde) {
    eventos.publishEvent(new FalhaInterna(e, onde, "pedido-1"));
  }

  private JsonNode lista(Cliente c) {
    falhas.gravar();
    return c.get(ROTA).corpo();
  }

  private static Map<String, Object> daTela(String tipo) {
    return Map.of("tipo", tipo, "tela", "/alunos/n", "onde", List.of("chunk-A.js:1:2"));
  }

  @Test
  void soOAdministradorVe() {
    long id = lista(comUma()).get(0).path("id").asLong();
    for (Cargo c : Cargo.values()) {
      if (c == Cargo.ADMINISTRADOR) continue;
      Cliente x = como(c);
      assertThat(x.get(ROTA).codigo()).as(c.name()).isEqualTo("sem_permissao");
      assertThat(x.pedir("PUT", ROTA + "/" + id, Map.of("nota", "")).codigo())
          .as(c.name())
          .isEqualTo("sem_permissao");
      assertThat(x.get("/api/sessao").corpo().path("permissoes").has("falhas:ver")).isFalse();
    }
    assertThat(contar("falha_do_sistema WHERE resolvida_em IS NOT NULL")).isZero();
    assertThat(contar("notificacao WHERE texto = 'FALHA_NO_SISTEMA'")).isEqualTo(1);
    assertThat(
            contar(
                "notificacao n JOIN usuario u ON u.id = n.usuario_id"
                    + " WHERE n.texto = 'FALHA_NO_SISTEMA' AND u.cargo = 'ADMINISTRADOR'"))
        .isEqualTo(1);
  }

  private Cliente comUma() {
    Cliente adm = como(Cargo.ADMINISTRADOR);
    quebrar(new IllegalStateException("Bruno Sales, CPF 529.982.247-25"), "GET /api/turmas/{id}");
    return adm;
  }

  @Test
  void aMesmaFalhaContaEmVezDeRepetirENaoGuardaAMensagem() {
    Cliente adm = comUma();
    quebrar(new IllegalStateException("outra pessoa"), "GET /api/turmas/{id}");
    JsonNode l = lista(adm);
    assertThat(l).hasSize(1);
    assertThat(l.get(0).path("causa").asString()).isEqualTo("SERVIDOR");
    assertThat(l.get(0).path("onde").asString()).isEqualTo("GET /api/turmas/{id}");
    assertThat(l.get(0).path("vezes").asInt()).isEqualTo(2);
    assertThat(l.toString()).contains("IllegalStateException").doesNotContain("Bruno", "529.982");
    quebrar(new IllegalStateException(), "GET /api/turmas/{id}");
    assertThat(lista(adm).get(0).path("vezes").asInt()).isEqualTo(3);
    assertThat(contar("notificacao WHERE texto = 'FALHA_NO_SISTEMA'")).isEqualTo(1);
  }

  @Test
  void resolvidaSaiDaListaEVoltaSeAcontecerDeNovo() {
    Cliente adm = comUma();
    String uma = ROTA + "/" + lista(adm).get(0).path("id").asLong();
    assertThat(adm.pedir("PUT", uma, Map.of("nota", "x".repeat(501))).status()).isEqualTo(400);
    JsonNode r = adm.pedir("PUT", uma, Map.of("nota", " Reiniciado ")).corpo();
    assertThat(r.path("aberta").asBoolean()).isFalse();
    assertThat(r.path("resolvida").path("nota").asString()).isEqualTo("Reiniciado");
    assertThat(r.path("resolvida").path("por").asString()).isEqualTo("administrador");
    assertThat(adm.pedir("PUT", uma, Map.of("nota", "")).codigo()).isEqualTo("falha_resolvida");
    assertThat(adm.pedir("PUT", ROTA + "/999", Map.of("nota", "")).status()).isEqualTo(404);
    assertThat(contar("notificacao WHERE texto = 'FALHA_NO_SISTEMA' AND NOT lida")).isZero();
    quebrar(new IllegalStateException(), "GET /api/turmas/{id}");
    JsonNode volta = lista(adm).get(0);
    assertThat(volta.path("aberta").asBoolean()).isTrue();
    assertThat(volta.path("voltou").asBoolean()).isTrue();
    assertThat(contar("notificacao WHERE texto = 'FALHA_NO_SISTEMA' AND NOT lida")).isEqualTo(1);
  }

  @Test
  void aTelaQueQuebraAparece() {
    Cliente adm = como(Cargo.ADMINISTRADOR);
    Cliente p = como(Cargo.PROFESSOR);
    p.pedir("POST", "/api/erros", daTela("TypeError"));
    p.pedir("POST", "/api/erros", daTela("VersaoAntiga"));
    // O servidor já anotou a falha dele: não conta duas vezes.
    p.pedir(
        "POST",
        "/api/erros",
        Map.of("tipo", "api", "tela", "/alunos", "codigo", "servidor", "onde", List.of()));
    assertThat(lista(adm)).hasSize(2);
    assertThat(lista(adm).findValuesAsString("causa"))
        .containsExactlyInAnyOrder("TELA", "VERSAO_ANTIGA");
  }

  @Test
  void cadaCausaTemOSeuNome() {
    assertThat(Causa.de(new IllegalStateException())).isEqualTo(Causa.SERVIDOR);
    assertThat(Causa.de(new DataAccessResourceFailureException("x"))).isEqualTo(Causa.BANCO);
    assertThat(Causa.de(new CannotCreateTransactionException("x"))).isEqualTo(Causa.BANCO);
    assertThat(Causa.de(new RuntimeException(new SQLException("x", "57P01"))))
        .isEqualTo(Causa.BANCO);
    assertThat(
            Causa.de(new DataAccessResourceFailureException("x", new SQLException("x", "53100"))))
        .isEqualTo(Causa.DISCO);
    assertThat(Causa.de(new RuntimeException(new IOException("No space left on device"))))
        .isEqualTo(Causa.DISCO);
    assertThat(Causa.de(new SQLException("x", "57014"))).isEqualTo(Causa.SOBRECARGA);
    assertThat(Causa.de(new SQLException("x", "23505"))).isEqualTo(Causa.SERVIDOR);
    assertThat(Causa.de(new Falha(503, "antivirus_fora"))).isEqualTo(Causa.ANTIVIRUS);
  }

  @Test
  void oBackupEOBancoForaDoArTambemAparecem() {
    Cliente adm = como(Cargo.ADMINISTRADOR);
    eventos.publishEvent(new ProblemaNoBackup());
    quebrar(new Falha(503, "backup_falhou"), "POST /api/backups");
    // Com o banco fora, cada rota falha: é um problema só.
    quebrar(new DataAccessResourceFailureException("x"), "GET /api/alunos");
    quebrar(new DataAccessResourceFailureException("x"), "GET /api/turmas");
    JsonNode l = lista(adm);
    assertThat(l.findValuesAsString("causa")).containsExactlyInAnyOrder("BACKUP", "BANCO");
    for (JsonNode f : l)
      assertThat(f.path("vezes").asInt())
          .isEqualTo(f.path("causa").asString().equals("BANCO") ? 2 : 1);
  }

  @Test
  void oQueNaoFoiGravadoEsperaOBancoVoltar() {
    Cliente adm = comUma();
    dono.sql("ALTER TABLE falha_do_sistema RENAME TO fora_do_ar").update();
    try {
      falhas.gravar();
      quebrar(new IllegalStateException(), "GET /api/turmas/{id}");
      falhas.gravar();
    } finally {
      dono.sql("ALTER TABLE fora_do_ar RENAME TO falha_do_sistema").update();
    }
    assertThat(lista(adm).get(0).path("vezes").asInt()).isEqualTo(2);
  }
}
