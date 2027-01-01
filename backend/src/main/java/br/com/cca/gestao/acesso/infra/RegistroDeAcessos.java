package br.com.cca.gestao.acesso.infra;

import br.com.cca.gestao.acesso.dominio.Evento;
import br.com.cca.gestao.acesso.dominio.TipoAlerta;
import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.seguranca.Aparelho;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * Entradas, recusas e alertas. O que foi digitado nunca é guardado: às vezes é a senha, no campo
 * errado.
 */
@Repository
public class RegistroDeAcessos {
  private static final Logger LOG = LoggerFactory.getLogger(RegistroDeAcessos.class);
  private static final String ERROS_RECENTES =
      """
      SELECT count(*) FROM acesso_log
      WHERE evento IN ('SENHA_ERRADA', 'CODIGO_ERRADO', 'CONTA_INEXISTENTE')
        AND em > now() - interval '15 minutes'
        AND ip <<= network(set_masklen(:ip::inet, CASE family(:ip::inet) WHEN 6 THEN 64 ELSE 32 END))
      """;

  private final JdbcClient banco;
  private final Avisos avisos;

  RegistroDeAcessos(JdbcClient banco, Avisos avisos) {
    this.avisos = avisos;
    this.banco = banco;
  }

  public void anotar(Evento evento, Long usuarioId, Aparelho de) {
    anotar(evento, usuarioId, de, null);
  }

  /**
   * @param rota o modelo do endereço que foi recusado, sem número de cadastro
   */
  public void anotar(Evento evento, Long usuarioId, Aparelho de, String rota) {
    banco
        .sql(
            """
            INSERT INTO acesso_log (usuario_id, evento, aparelho, ip, rota)
            VALUES (?, ?, ?, ?::inet, ?)
            """)
        .params(usuarioId, evento.name(), de.nome(), de.ip(), rota)
        .update();
  }

  /** Um de cada vez por endereço de rede: pedidos simultâneos não escapam da contagem. */
  public void enfileirar(Aparelho de) {
    banco
        .sql("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))")
        .param("entrada:" + de.rede())
        .query((r, n) -> 0)
        .list();
  }

  /**
   * Erros nos últimos 15 minutos vindos da mesma rede. No IPv6 vale o bloco inteiro, que é de um
   * dono só.
   */
  public long errosDaRede(Aparelho de) {
    return banco.sql(ERROS_RECENTES).param("ip", de.ip()).query(Long.class).single();
  }

  public long errosDoAparelho(Aparelho de) {
    return banco
        .sql(ERROS_RECENTES + " AND aparelho = :aparelho")
        .param("ip", de.ip())
        .param("aparelho", de.nome())
        .query(Long.class)
        .single();
  }

  public long negadosRecentes(long usuarioId) {
    return banco
        .sql(
            """
            SELECT count(*) FROM acesso_log
            WHERE evento = 'NEGADO' AND usuario_id = ? AND em > now() - interval '15 minutes'
            """)
        .param(usuarioId)
        .query(Long.class)
        .single();
  }

  /** O mesmo problema, ainda sem tratamento, não vira outro alerta. */
  public void alertar(TipoAlerta tipo, Long usuarioId, String aparelho) {
    int novo =
        banco
            .sql(
                """
                INSERT INTO alerta_seguranca (tipo, usuario_id, aparelho) VALUES (?, ?, ?)
                ON CONFLICT DO NOTHING
                """)
            .params(tipo.name(), usuarioId, aparelho)
            .update();
    if (novo == 0) return;
    LOG.warn("ALERTA_SEGURANCA tipo={} usuario={}", tipo, usuarioId);
    // A conta bloqueada tem um aviso próprio, para quem pode desbloquear.
    if (tipo != TipoAlerta.CONTA_BLOQUEADA)
      avisos.aQuemPode(
          "seguranca:ver",
          new Aviso(Aviso.Tipo.REGISTRO, "ALERTA_SEGURANCA", Map.of(), "/seguranca"),
          null);
  }
}
