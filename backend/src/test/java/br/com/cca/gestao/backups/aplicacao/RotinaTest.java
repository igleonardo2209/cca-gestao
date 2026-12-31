package br.com.cca.gestao.backups.aplicacao;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Banco;
import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.backups.infra.Cofre;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.valor.Datas;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.SQLException;
import java.time.DayOfWeek;
import java.time.ZonedDateTime;
import java.time.temporal.TemporalAdjusters;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class RotinaTest extends ComServidor {
  private static final byte[] PDF = "%PDF-1.7 conteúdo do anexo".getBytes();

  @Autowired private Rotina rotina;
  @Autowired private Cofre cofre;
  private Cliente d;

  @BeforeEach
  void limpar() throws IOException {
    for (String n : cofre.nomes()) cofre.apagarDoBanco(n);
    d = como(Cargo.DIRECAO);
  }

  private static ZonedDateTime agora() {
    return ZonedDateTime.now(Datas.ZONA);
  }

  private String nome(long id) {
    return dono.sql("SELECT nome FROM backup WHERE id = ?").param(id).query(String.class).single();
  }

  private long ultimo() {
    return dono.sql("SELECT max(id) FROM backup").query(Long.class).single();
  }

  /** Faz a cópia parecer antiga: na pasta e no registro. */
  private String envelhecer(long id, String nome) throws IOException {
    Path pasta = Banco.BACKUPS.resolve("banco");
    Files.move(pasta.resolve(nome(id)), pasta.resolve(nome));
    dono.sql("UPDATE backup SET nome = ? WHERE id = ?").params(nome, id).update();
    return nome;
  }

  private String anexo() {
    var r = d.enviar("/api/arquivos", "arquivo", "aviso.pdf", PDF);
    return dono.sql("SELECT chave FROM arquivo WHERE id = ?")
        .param(r.corpo().path("id").asLong())
        .query(String.class)
        .single();
  }

  private static void administrador(String sql) throws SQLException {
    try (var c = Banco.PG.getDatabase("postgres", "cca").getConnection();
        var s = c.createStatement()) {
      s.execute(sql);
    }
  }

  @Test
  void umaPorDiaComEnsaioUmaVezPorMes() {
    rotina.passar(agora());
    assertThat(contar("backup WHERE situacao = 'CONCLUIDO' AND testado_em IS NOT NULL"))
        .isEqualTo(1);
    // No mesmo dia não repete; a manual não conta como a do dia.
    rotina.passar(agora());
    assertThat(contar("backup")).isEqualTo(1);

    // No dia seguinte copia, mas o ensaio de ontem ainda vale.
    dono.sql("UPDATE backup SET inicio = inicio - interval '2 days', fim = fim - interval '2 days'")
        .update();
    d.pedir("POST", "/api/backups", null);
    rotina.passar(agora());
    assertThat(contar("backup")).isEqualTo(3);
    assertThat(contar("backup WHERE testado_em IS NOT NULL")).isEqualTo(1);

    // Um mês depois do ensaio, ensaia de novo.
    dono.sql(
            "UPDATE backup SET inicio = inicio - interval '30 days', fim = fim - interval '30"
                + " days', testado_em = testado_em - interval '30 days'")
        .update();
    rotina.passar(agora());
    assertThat(contar("backup WHERE testado_em > now() - interval '1 day'")).isEqualTo(1);
  }

  @Test
  void domingoESemanalEAntesDasTresValeODiaAnterior() {
    ZonedDateTime domingo = agora().with(TemporalAdjusters.previous(DayOfWeek.SUNDAY)).withHour(4);
    rotina.passar(domingo);
    assertThat(contar("backup WHERE tipo = 'SEMANAL'")).isEqualTo(1);
    dono.sql("TRUNCATE backup CASCADE").update();
    rotina.passar(domingo.withHour(2));
    assertThat(contar("backup WHERE tipo = 'DIARIO'")).isEqualTo(1);
    dono.sql("TRUNCATE backup CASCADE").update();
    rotina.passar(domingo.plusDays(1).withHour(2));
    assertThat(contar("backup WHERE tipo = 'SEMANAL'")).isEqualTo(1);
  }

  @Test
  void falhaTentaDeNovoSoDepoisDeUmaHoraEAteTresVezes() throws Exception {
    administrador("CREATE SCHEMA alheio; CREATE TABLE alheio.x (y int)");
    try {
      rotina.passar(agora());
      rotina.passar(agora());
      assertThat(contar("backup WHERE situacao = 'FALHOU'")).isEqualTo(1);
      // Às 3h começa outro dia, e a conta recomeça.
      ZonedDateTime depois = agora().plusHours(1).plusMinutes(1);
      if (depois.toLocalTime().getHour() != 3) {
        rotina.passar(depois);
        assertThat(contar("backup WHERE situacao = 'FALHOU'")).isEqualTo(2);
      }
      dono.sql(
              """
              INSERT INTO backup (tipo, inicio, fim, situacao, tamanho_banco, tamanho_arquivos,
                ausentes)
              SELECT 'DIARIO', now(), now(), 'FALHOU', 0, 0, 0 FROM generate_series(1, 3)
              """)
          .update();
      long antes = contar("backup");
      if (depois.toLocalTime().getHour() != 3) rotina.passar(depois);
      assertThat(contar("backup")).isEqualTo(antes);
    } finally {
      administrador("DROP SCHEMA alheio CASCADE");
    }
  }

  @Test
  void vencidaSaiComOsAnexosQueSoElaUsava() throws Exception {
    String some = anexo();
    d.pedir("POST", "/api/backups", null);
    long velha = ultimo();
    String nomeVelha = envelhecer(velha, "cca-20250105-030000000-aaaa.bkp");
    d.pedir("POST", "/api/backups", null);
    long pedida = ultimo();
    String nomePedida = envelhecer(pedida, "cca-20250106-030000000-aaaa.bkp");
    // Sem registro no banco: acontece depois de uma restauração.
    Path pasta = Banco.BACKUPS.resolve("banco");
    Files.copy(pasta.resolve(nomeVelha), pasta.resolve("cca-20250107-030000000-aaaa.bkp"));
    Files.write(pasta.resolve(nomeVelha + ".parcial"), new byte[1]);

    var r = d.pedir("POST", "/api/backups/" + pedida + "/restauracao", pedido("Erro", "RESTAURAR"));
    assertThat(r.status()).as("" + r.corpo()).isEqualTo(200);

    // O anexo deixa de existir no sistema e outro entra.
    dono.sql("DELETE FROM arquivo").update();
    String fica = anexo();
    rotina.passar(agora());

    assertThat(cofre.nomes()).hasSize(2).contains(nomePedida).doesNotContain(nomeVelha);
    assertThat(Files.exists(pasta.resolve(nomeVelha + ".parcial"))).isFalse();
    // A pedida ainda usa o anexo antigo.
    assertThat(Files.exists(cofre.doArquivo(some))).isTrue();
    assertThat(d.get("/api/backups").corpo().path("backups")).hasSize(2);
    var sumiu =
        d.pedir("POST", "/api/backups/" + velha + "/restauracao", pedido("Erro", "RESTAURAR"));
    assertThat(sumiu.status()).isEqualTo(404);

    // Cancelado o pedido, ela sai na próxima vez, e o anexo também.
    long id = r.corpo().path("restauracoes").path(0).path("id").asLong();
    assertThat(d.pedir("DELETE", "/api/backups/restauracoes/" + id, null).status()).isEqualTo(200);
    dono.sql("DELETE FROM restauracao; DELETE FROM backup WHERE tipo <> 'MANUAL'").update();
    rotina.passar(agora());
    assertThat(cofre.nomes()).doesNotContain(nomePedida);
    assertThat(Files.exists(cofre.doArquivo(some))).isFalse();
    assertThat(Files.exists(cofre.doArquivo(fica))).isTrue();
  }

  private static Map<String, String> pedido(String motivo, String palavra) {
    return Map.of("motivo", motivo, "senha", SENHA, "palavra", palavra);
  }

  @Test
  void pedidoDeRestauracaoPedeMotivoSenhaEPalavra() {
    d.pedir("POST", "/api/backups", null);
    String rota = "/api/backups/" + ultimo() + "/restauracao";
    assertThat(d.pedir("POST", rota, pedido(" ", "RESTAURAR")).status()).isEqualTo(400);
    assertThat(d.pedir("POST", rota, pedido("Erro", "restaurar")).codigo())
        .isEqualTo("palavra_incorreta");
    var errada = Map.of("motivo", "Erro", "senha", "outra-senha-1", "palavra", "RESTAURAR");
    assertThat(d.pedir("POST", rota, errada).codigo()).isEqualTo("senha_atual_incorreta");
    assertThat(contar("acesso_log WHERE evento = 'SENHA_ERRADA'")).isEqualTo(1);
    assertThat(contar("restauracao")).isZero();

    var r = d.pedir("POST", rota, pedido(" Erro no fechamento ", "RESTAURAR"));
    var x = r.corpo().path("restauracoes").path(0);
    assertThat(x.path("motivo").asString()).isEqualTo("Erro no fechamento");
    assertThat(x.path("situacao").asString()).isEqualTo("SOLICITADA");
    assertThat(x.path("backupEm").asString())
        .isEqualTo(r.corpo().path("backups").path(0).path("inicio").asString());
    assertThat(d.pedir("POST", rota, pedido("Outro", "RESTAURAR")).codigo())
        .isEqualTo("restauracao_aberta");

    String cancelar = "/api/backups/restauracoes/" + x.path("id").asLong();
    assertThat(d.pedir("DELETE", cancelar, null).status()).isEqualTo(200);
    assertThat(d.pedir("DELETE", cancelar, null).codigo()).isEqualTo("restauracao_encerrada");
    assertThat(d.pedir("DELETE", "/api/backups/restauracoes/999", null).status()).isEqualTo(404);
    assertThat(contar("auditoria WHERE registro_tipo = 'restauracao'")).isEqualTo(2);

    dono.sql(
            """
            INSERT INTO backup (tipo, inicio, fim, situacao, tamanho_banco, tamanho_arquivos, ausentes)
            VALUES ('DIARIO', now(), now(), 'FALHOU', 0, 0, 0)
            """)
        .update();
    assertThat(
            d.pedir(
                    "POST",
                    "/api/backups/" + ultimo() + "/restauracao",
                    pedido("Erro", "RESTAURAR"))
                .codigo())
        .isEqualTo("backup_invalido");
  }
}
