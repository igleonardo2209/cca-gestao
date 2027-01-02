package br.com.cca.gestao.compartilhado.seguranca;

import br.com.cca.gestao.compartilhado.erro.Falha;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;

/** Confere a permissão antes de ler o corpo do pedido. O que não foi declarado é recusado. */
@Component
class ConferePermissao implements HandlerInterceptor {
  private static final Logger LOG = LoggerFactory.getLogger(ConferePermissao.class);
  private final ApplicationEventPublisher eventos;

  ConferePermissao(ApplicationEventPublisher eventos) {
    this.eventos = eventos;
  }

  @Override
  public boolean preHandle(HttpServletRequest pedido, HttpServletResponse resposta, Object alvo) {
    // A volta de um pedido que já passou por aqui.
    if (pedido.getDispatcherType() == DispatcherType.ASYNC) return true;
    if (!(alvo instanceof HandlerMethod rota)) return true;
    if (rota.hasMethodAnnotation(Publico.class)) return true;
    UsuarioAtual u = UsuarioAtual.buscar().orElseThrow(() -> new Falha(401, "sessao_expirada"));
    Autenticado basta = rota.getMethodAnnotation(Autenticado.class);
    if (u.senhaPendente() && (basta == null || !basta.comSenhaPendente()))
      throw new Falha(403, "trocar_senha");
    if (basta != null && (basta.naTv() || u.cargo() != Cargo.PAINEL)) return true;
    Exige exige = rota.getMethodAnnotation(Exige.class);
    if (exige == null && basta == null)
      LOG.error("Rota sem permissão declarada: {}", rota.getShortLogMessage());
    if (exige == null || !cabe(exige, u)) {
      eventos.publishEvent(new AcessoNegado(u, tentado(pedido)));
      throw new Falha(403, "sem_permissao");
    }
    return true;
  }

  /** "GET /api/alunos/{id}": o modelo, para o registro não guardar de quem era. */
  private static String tentado(HttpServletRequest pedido) {
    Object modelo = pedido.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
    return pedido.getMethod() + " " + (modelo == null ? "/" : modelo);
  }

  private static boolean cabe(Exige exige, UsuarioAtual u) {
    if (exige.naTv() && u.pode(Permissoes.TELA_DA_TV)) return true;
    return exige.todasTurmas()
        ? u.permissoes().get(exige.value()) == Alcance.TODOS
        : u.pode(exige.value());
  }
}
