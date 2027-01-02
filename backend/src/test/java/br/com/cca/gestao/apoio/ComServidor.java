package br.com.cca.gestao.apoio;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.compartilhado.memoria.Memoria;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.EnumMap;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DelegatingDataSource;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.test.context.ContextConfiguration;

/** Servidor no ar, banco limpo e uma pessoa de cada cargo antes de cada teste. */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@ContextConfiguration(initializers = Banco.class)
public abstract class ComServidor {
  public static final String SENHA = "uma-senha-de-teste";
  private static final String HASH = new Argon2PasswordEncoder(16, 32, 1, 19_456, 2).encode(SENHA);

  @LocalServerPort private int porta;

  /** O usuário da aplicação, com os limites que ele tem na produção. */
  @Autowired protected JdbcClient app;

  @Autowired private Memoria memoria;

  /** O dono do banco, só para preparar e conferir. */
  protected JdbcClient dono;

  protected final Map<Cargo, Long> ids = new EnumMap<>(Cargo.class);

  @BeforeEach
  void limpar() throws SQLException {
    // Mexer no banco por fora não passa pelo sistema: a memória das contas precisa ser avisada.
    dono =
        JdbcClient.create(
            new DelegatingDataSource(Banco.PG.getDatabase("postgres", "cca")) {
              @Override
              public Connection getConnection() throws SQLException {
                memoria.esquecer();
                return super.getConnection();
              }
            });
    dono.sql(
            """
            SET session_replication_role = replica;
            TRUNCATE falha_do_sistema, pdf_livro, material_pedido, pedido_livro, passo_solicitacao, solicitacao, aviso_tv, aluno_no_champions, ponto_champions, nota_thematic, thematic, presenca_no_clube, encontro, contrato, periodo_rematricula, restauracao, backup, pedido_lgpd, arquivo, foto, autorizacao_imagem, dashboard_escolha, documento, mudanca_configuracao, central_avisos, notificacao, comunicado_leitura, comunicado, auditoria, acesso_log, senha_historico, alerta_seguranca, sessao, codigo_reserva,
              evento_turma, evento, plano_edicao, plano_comentario, plano,
              resultado, fechamento, observacao_boletim, divisao_prova, alteracao_nota, nota,
              avaliacao_turma, reposicao, correcao, entrega, presenca, aula,
              substituicao, vinculo_ciclo, vinculo, turma_ciclo, turma, ano_letivo,
              movimento, ausencia, anotacao, nivelamento, percurso, aluno_responsavel, aluno,
              responsavel, usuario, colaborador, configuracao RESTART IDENTITY CASCADE;
            RESET session_replication_role;
            """)
        .update();
    dono.sql("ALTER SEQUENCE aluno_codigo_seq RESTART").update();
    // Os livros da escola vêm da migration; os testes só mexem nos que criam.
    dono.sql(
            """
            SET session_replication_role = replica;
            DELETE FROM criterio_prova WHERE esquema_id > 20;
            DELETE FROM criterio WHERE esquema_id > 20;
            DELETE FROM esquema_avaliacao WHERE id > 20;
            DELETE FROM livro WHERE id > 22;
            DELETE FROM idioma WHERE id > 2;
            UPDATE idioma SET niveis = '{A1,A2,B1,B2,C1,C2}', ativo = true, ordem = id - 1;
            DELETE FROM criterio_champions WHERE id > 3;
            UPDATE criterio_champions SET pontos = CASE origem WHEN 'PRESENCA' THEN 10 ELSE 5 END;
            UPDATE ajuste_tv SET aniversariantes = true, avisos = true, champions = true,
              eventos = true, idade = true, segundos = 20;
            UPDATE livro SET paginas = NULL WHERE paginas IS NOT NULL;
            RESET session_replication_role;
            """)
        .update();
    // O administrador só existe no teste que o chama: os outros contam uma pessoa de acesso total.
    for (Cargo c : Cargo.values())
      if (c != Cargo.ADMINISTRADOR) ids.put(c, pessoa(c, c.name().toLowerCase()));
  }

  /** Cria a pessoa e o acesso, já com senha definitiva. Devolve o número do cadastro. */
  protected long pessoa(Cargo cargo, String nome) {
    long id =
        semAcesso(
            nome,
            cargo.daAula() ? "PROFESSOR" : cargo == Cargo.PAINEL ? "PAINEL" : "FUNCIONARIO",
            cargo.name());
    dono.sql(
            """
            INSERT INTO usuario (colaborador_id, cargo, email, usuario, senha_hash, senha_desde, provisoria,
              preferencias)
            VALUES (?, ?, ?, ?, ?, now(), false,
              '{"idioma":"pt-BR","tema":"claro","tamanhoTexto":100,"menuRecolhido":false,"tutorialVisto":true}')
            """)
        .params(
            id,
            cargo.name(),
            cargo == Cargo.PAINEL ? null : conta(nome, cargo),
            cargo == Cargo.PAINEL ? nome : null,
            HASH)
        .update();
    return id;
  }

  /** A TV entra com nome de usuário. */
  private static String conta(String nome, Cargo cargo) {
    return cargo == Cargo.PAINEL ? nome : nome + "@teste.local";
  }

  protected long semAcesso(String nome, String tipo, String cargo) {
    return dono.sql(
            """
            INSERT INTO colaborador (codigo, tipo, nome, admissao, cargo)
            VALUES ('T' || (SELECT count(*) + 1 FROM colaborador), ?, ?, '2020-02-03', ?) RETURNING id
            """)
        .params(tipo, nome, cargo)
        .query(Long.class)
        .single();
  }

  protected Cliente navegador() {
    return new Cliente(porta, "Mozilla/5.0 (iPhone) Version/19 Safari/605");
  }

  protected Cliente navegador(String agente) {
    return new Cliente(porta, agente);
  }

  protected Cliente como(Cargo cargo) {
    ids.computeIfAbsent(cargo, c -> pessoa(c, c.name().toLowerCase()));
    return entrarComo(conta(cargo.name().toLowerCase(), cargo));
  }

  protected Cliente como(String nome) {
    return entrarComo(nome + "@teste.local");
  }

  private Cliente entrarComo(String email) {
    Cliente c = navegador();
    assertThat(c.entrar(email, SENHA).status()).isEqualTo(200);
    return c;
  }

  protected void configurar(String json) {
    dono.sql("INSERT INTO configuracao (chave, valor) VALUES ('seguranca', ?::jsonb)")
        .param(json)
        .update();
  }

  protected long contar(String sql, Object... valores) {
    return dono.sql("SELECT count(*) FROM " + sql).params(valores).query(Long.class).single();
  }
}
