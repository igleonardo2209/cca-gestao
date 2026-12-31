package br.com.cca.gestao.compartilhado.erro;

import jakarta.servlet.FilterChain;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import org.apache.tomcat.util.http.InvalidParameterException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Dá um número a cada pedido, para achar a falha sem citar a pessoa, e segura o que escapar do
 * resto.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class PrimeiroFiltro extends OncePerRequestFilter {
  private static final Logger LOG = LoggerFactory.getLogger(PrimeiroFiltro.class);

  private final ApplicationEventPublisher eventos;

  PrimeiroFiltro(ApplicationEventPublisher eventos) {
    this.eventos = eventos;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest pedido, HttpServletResponse resposta, FilterChain cadeia)
      throws IOException {
    String numero = UUID.randomUUID().toString();
    MDC.put(Problema.CORRELACAO, numero);
    resposta.setHeader("X-Correlacao", numero);
    try {
      cadeia.doFilter(pedido, resposta);
    } catch (InvalidParameterException e) {
      // Endereço malformado, lido antes de chegar a uma rota.
      if (!resposta.isCommitted()) Problema.escrever(resposta, 400, "dados_invalidos");
    } catch (Exception e) {
      LOG.error("Falha fora das rotas: {}", Rastro.de(e));
      eventos.publishEvent(new FalhaInterna(e, "entrada do servidor", numero));
      if (!resposta.isCommitted()) {
        resposta.resetBuffer();
        Problema.escrever(resposta, 500, "servidor");
      }
    } finally {
      MDC.remove(Problema.CORRELACAO);
    }
  }
}
