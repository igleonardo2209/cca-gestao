package br.com.cca.gestao.compartilhado.auditoria;

import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import java.util.List;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Abrir a ficha de alguém também deixa rastro, e abrir fichas demais vira alerta. */
@Service
public class Consultas {
  static final int MAXIMO = 40;

  /** Muitas fichas abertas em pouco tempo pela mesma pessoa. */
  public record Demais(long usuarioId, String aparelho) {}

  private final JdbcClient banco;
  private final Auditoria auditoria;
  private final ApplicationEventPublisher eventos;

  Consultas(JdbcClient banco, Auditoria auditoria, ApplicationEventPublisher eventos) {
    this.banco = banco;
    this.auditoria = auditoria;
    this.eventos = eventos;
  }

  @Transactional
  public void registrar(Auditavel.Registro r) {
    UsuarioAtual u = UsuarioAtual.buscar().orElseThrow();
    List<String> recentes =
        banco
            .sql(
                """
                SELECT rota FROM auditoria
                WHERE usuario_id = ? AND acao = 'CONSULTOU' AND em > now() - interval '10 minutes'
                """)
            .param(u.id())
            .query(String.class)
            .list();
    // Voltar à mesma ficha em seguida é a mesma consulta.
    if (recentes.contains(r.rota())) return;
    auditoria.registrar(Auditoria.Acao.CONSULTOU, r, List.of());
    if (recentes.size() + 1 >= MAXIMO)
      eventos.publishEvent(new Demais(u.id(), u.aparelho().nome()));
  }
}
