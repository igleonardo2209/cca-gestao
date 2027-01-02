package br.com.cca.gestao.acesso.infra;

import br.com.cca.gestao.acesso.dominio.Evento;
import br.com.cca.gestao.acesso.dominio.Usuario;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.Aparelho;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.Cifra;
import br.com.cca.gestao.compartilhado.seguranca.Permissoes;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Sessões abertas. O banco guarda só o resumo do cookie: quem ler a tabela não entra no lugar de
 * ninguém.
 */
@Repository
public class Sessoes {
  /** Mesmo em uso, a sessão termina e a pessoa entra de novo. */
  private static final Duration MAXIMO = Duration.ofHours(12);

  /** Na TV ninguém entra de novo toda manhã: só cai se ficar um mês desligada (D71). */
  public static final Duration MAXIMO_TV = Duration.ofDays(180);

  private static final Duration PARADA_TV = Duration.ofDays(30);

  private static final Duration VALIDADE_CODIGO = Duration.ofMinutes(5);

  /** Evita uma gravação por pedido. */
  private static final Duration FOLGA = Duration.ofSeconds(30);

  private static final String ABERTAS =
      """
      SELECT s.id, u.colaborador_id, c.nome, u.cargo, s.aparelho, s.inicio, s.ultimo_uso
      FROM sessao s JOIN usuario u ON u.id = s.usuario_id JOIN colaborador c ON c.id = u.colaborador_id
      WHERE NOT s.pendente
        AND s.ultimo_uso > now() - CASE WHEN u.cargo = 'PAINEL' THEN interval '30 days'
          ELSE make_interval(mins => :minutos) END
        AND s.inicio > now() - CASE WHEN u.cargo = 'PAINEL' THEN interval '180 days'
          ELSE interval '12 hours' END
        AND u.ativo AND c.ativo
      """;

  public record Aberta(
      long id,
      long colaboradorId,
      String nome,
      Cargo cargo,
      String aparelho,
      Instant inicio,
      Instant ultimo,
      boolean atual) {}

  private record Linha(UsuarioAtual quem, Instant inicio, Instant ultimo, boolean liberado) {}

  private final JdbcClient banco;
  private final RegistroDeAcessos acessos;
  private final Configuracoes configuracoes;

  Sessoes(JdbcClient banco, RegistroDeAcessos acessos, Configuracoes configuracoes) {
    this.banco = banco;
    this.acessos = acessos;
    this.configuracoes = configuracoes;
  }

  /** Devolve o valor do cookie, que não fica guardado em lugar nenhum. */
  public String abrir(long usuarioId, boolean pendente, Aparelho de) {
    String token = Cifra.sortearToken();
    banco
        .sql(
            """
            INSERT INTO sessao (token_hash, usuario_id, pendente, aparelho, ip)
            VALUES (?, ?, ?, ?, ?::inet)
            """)
        .params(Cifra.resumo(token), usuarioId, pendente, de.nome(), de.ip())
        .update();
    return token;
  }

  /**
   * Quem está nesta sessão, com cargo e permissões lidos agora: tirar um acesso vale no pedido
   * seguinte.
   */
  @Transactional
  public Optional<UsuarioAtual> reconhecer(String token, Aparelho de, boolean uso) {
    Configuracoes.Seguranca regras = configuracoes.seguranca();
    Optional<Linha> achada =
        banco
            .sql(
                """
                SELECT s.id, s.inicio, s.ultimo_uso, s.usuario_id, u.colaborador_id, c.nome, u.cargo,
                  u.provisoria, u.senha_desde, u.ativo AND c.ativo AND NOT u.bloqueado AS liberado,
                  p.alcance, p.permissoes
                FROM sessao s JOIN usuario u ON u.id = s.usuario_id
                JOIN colaborador c ON c.id = u.colaborador_id JOIN perfil p ON p.cargo = u.cargo
                WHERE s.token_hash = ? AND NOT s.pendente
                """)
            .param(Cifra.resumo(token))
            .query((r, n) -> linha(r, de, regras.senhaValidade()))
            .optional();
    if (achada.isEmpty()) return Optional.empty();
    Linha s = achada.get();
    Instant agora = Instant.now();
    boolean tv = s.quem.cargo() == Cargo.PAINEL;
    Duration parada = tv ? PARADA_TV : Duration.ofMinutes(regras.sessaoMinutos());
    boolean vencida =
        s.ultimo.isBefore(agora.minus(parada))
            || s.inicio.isBefore(agora.minus(tv ? MAXIMO_TV : MAXIMO));
    if (vencida || !s.liberado) {
      if (fechar(s.quem.sessaoId()) && vencida) acessos.anotar(Evento.EXPIROU, s.quem.id(), de);
      return Optional.empty();
    }
    if (uso && s.ultimo.isBefore(agora.minus(FOLGA)))
      banco
          .sql("UPDATE sessao SET ultimo_uso = now() WHERE id = ?")
          .param(s.quem.sessaoId())
          .update();
    return Optional.of(s.quem);
  }

  /** Quem acertou a senha e ainda deve o código. */
  public Optional<Long> esperandoCodigo(String token) {
    return banco
        .sql(
            """
            SELECT usuario_id FROM sessao
            WHERE token_hash = ? AND pendente AND inicio > now() - make_interval(secs => ?)
            """)
        .params(Cifra.resumo(token), VALIDADE_CODIGO.toSeconds())
        .query(Long.class)
        .optional();
  }

  /** Troca o valor do cookie sem encerrar a sessão. */
  public String renovar(long sessaoId) {
    String token = Cifra.sortearToken();
    banco
        .sql("UPDATE sessao SET token_hash = ? WHERE id = ?")
        .params(Cifra.resumo(token), sessaoId)
        .update();
    return token;
  }

  public boolean fechar(long sessaoId) {
    return banco.sql("DELETE FROM sessao WHERE id = ?").param(sessaoId).update() > 0;
  }

  public void descartar(String token) {
    banco.sql("DELETE FROM sessao WHERE token_hash = ?").param(Cifra.resumo(token)).update();
  }

  /** Tira a pessoa de todos os aparelhos, menos da sessão informada (0 para nenhuma). */
  public void encerrarTodas(long usuarioId, long menos) {
    encerrar(
        """
        DELETE FROM sessao s WHERE usuario_id = :a AND id <> :b
        """,
        usuarioId,
        menos,
        Evento.SESSAO_ENCERRADA);
  }

  /** Encerra uma, se for da pessoa informada (0 para qualquer uma). Devolve se existia. */
  public boolean encerrarUma(long sessaoId, long usuarioId) {
    return encerrar(
            """
            DELETE FROM sessao s WHERE id = :a AND :b IN (0, usuario_id) AND NOT pendente
            """,
            sessaoId,
            usuarioId,
            Evento.SESSAO_ENCERRADA)
        > 0;
  }

  /** Limpa as que venceram sem ninguém voltar. */
  @Transactional
  public void limparVencidas() {
    encerrar(
        """
        DELETE FROM sessao s USING usuario u WHERE u.id = s.usuario_id AND (
          s.inicio < now() - CASE WHEN u.cargo = 'PAINEL' THEN interval '180 days'
            ELSE make_interval(hours => :a::int) END
          OR s.ultimo_uso < now() - CASE WHEN u.cargo = 'PAINEL' THEN interval '30 days'
            ELSE make_interval(mins => :b::int) END
          OR (s.pendente AND s.inicio < now() - interval '5 minutes'))
        """,
        MAXIMO.toHours(),
        configuracoes.seguranca().sessaoMinutos(),
        Evento.EXPIROU);
  }

  public List<Aberta> abertas(Long usuarioId, long atual) {
    return banco
        .sql(
            ABERTAS
                + (usuarioId == null ? "" : " AND u.id = :usuario")
                + " ORDER BY (s.id = :atual) DESC, s.ultimo_uso DESC")
        .param("minutos", configuracoes.seguranca().sessaoMinutos())
        .param("usuario", usuarioId)
        .param("atual", atual)
        .query((r, n) ->
            new Aberta(
                r.getLong("id"),
                r.getLong("colaborador_id"),
                r.getString("nome"),
                Cargo.valueOf(r.getString("cargo")),
                r.getString("aparelho"),
                r.getTimestamp("inicio").toInstant(),
                r.getTimestamp("ultimo_uso").toInstant(),
                r.getLong("id") == atual))
        .list();
  }

  /** O registro leva o aparelho da sessão encerrada, não o de quem encerrou. */
  private int encerrar(String apagar, long a, long b, Evento evento) {
    return banco
        .sql(
            "WITH fora AS ("
                + apagar
                + """
                 RETURNING s.usuario_id, s.aparelho, s.ip, s.pendente)
                INSERT INTO acesso_log (usuario_id, evento, aparelho, ip)
                SELECT usuario_id, :evento, aparelho, ip FROM fora WHERE NOT pendente
                """)
        .param("a", a)
        .param("b", b)
        .param("evento", evento.name())
        .update();
  }

  private static Linha linha(ResultSet r, Aparelho de, int senhaValidade) throws SQLException {
    Cargo cargo = Cargo.valueOf(r.getString("cargo"));
    var quem =
        new UsuarioAtual(
            r.getLong("usuario_id"),
            r.getLong("colaborador_id"),
            r.getString("nome"),
            cargo,
            Permissoes.expandir(
                cargo,
                Alcance.valueOf(r.getString("alcance")),
                List.of((String[]) r.getArray("permissoes").getArray())),
            Usuario.trocaPendente(
                    cargo,
                    r.getBoolean("provisoria"),
                    r.getTimestamp("senha_desde").toInstant(),
                    senhaValidade)
                != null,
            r.getLong("id"),
            de);
    return new Linha(
        quem,
        r.getTimestamp("inicio").toInstant(),
        r.getTimestamp("ultimo_uso").toInstant(),
        r.getBoolean("liberado"));
  }
}
