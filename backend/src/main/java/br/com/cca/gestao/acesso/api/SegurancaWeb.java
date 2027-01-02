package br.com.cca.gestao.acesso.api;

import br.com.cca.gestao.acesso.infra.Sessoes;
import br.com.cca.gestao.compartilhado.erro.Problema;
import br.com.cca.gestao.compartilhado.seguranca.LimiteDePedidos;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.session.NullAuthenticatedSessionStrategy;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;

/**
 * Primeira barreira: sem sessão, só a entrada responde. A permissão de cada rota é conferida
 * depois.
 */
@Configuration
@ConditionalOnWebApplication
class SegurancaWeb {
  @Bean
  SecurityFilterChain filtros(
      HttpSecurity http,
      Sessoes sessoes,
      Cookies cookies,
      CsrfTokenRepository codigos,
      @Value("${cca.limite-rede}") int limiteRede,
      @Value("${cca.limite-pessoa}") int limitePessoa) {
    var filtro =
        new SessaoFiltro(
            sessoes, cookies, new LimiteDePedidos(limiteRede), new LimiteDePedidos(limitePessoa));
    return http.addFilterBefore(filtro, CsrfFilter.class)
        // O padrão trocaria o código a cada pedido: com dois ao mesmo tempo, o seguinte seria
        // recusado.
        .csrf(c ->
            c.spa()
                .csrfTokenRepository(codigos)
                .csrfTokenRequestHandler(new CodigoNoCabecalho())
                .sessionAuthenticationStrategy(new NullAuthenticatedSessionStrategy()))
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .formLogin(AbstractHttpConfigurer::disable)
        .httpBasic(AbstractHttpConfigurer::disable)
        .logout(AbstractHttpConfigurer::disable)
        .requestCache(AbstractHttpConfigurer::disable)
        .headers(h ->
            h.contentSecurityPolicy(
                    c -> c.policyDirectives("default-src 'none'; frame-ancestors 'none'"))
                .referrerPolicy(r -> r.policy(ReferrerPolicy.NO_REFERRER)))
        .exceptionHandling(e ->
            e.authenticationEntryPoint((p, r, x) -> Problema.escrever(r, 401, "sessao_expirada"))
                // A resposta já leva um código novo contra pedidos forjados: tentar de novo
                // funciona.
                .accessDeniedHandler((p, r, x) ->
                    Problema.escrever(
                        r, 403, x instanceof CsrfException ? "pagina_antiga" : "sem_permissao")))
        .authorizeHttpRequests(a ->
            // Voltas internas de um pedido já conferido, como o canal de avisos ao fechar. Ninguém
            // chega a elas de fora.
            a.dispatcherTypeMatchers(
                    DispatcherType.ERROR, DispatcherType.ASYNC, DispatcherType.INCLUDE)
                .permitAll()
                .requestMatchers(HttpMethod.POST, "/api/sessao", "/api/sessao/codigo")
                .permitAll()
                .requestMatchers(HttpMethod.GET, "/actuator/health")
                .permitAll()
                .anyRequest()
                .authenticated())
        .build();
  }

  /**
   * O código só vale no cabeçalho. Aceito também no corpo, como é de fábrica, o servidor leria
   * inteiro para a memória o envio de quem nem entrou (D148).
   */
  private static final class CodigoNoCabecalho extends CsrfTokenRequestAttributeHandler {
    @Override
    public void handle(
        HttpServletRequest pedido, HttpServletResponse resposta, Supplier<CsrfToken> codigo) {
      super.handle(pedido, resposta, codigo);
      // Lido agora, o cookie com o código vai na primeira resposta.
      codigo.get();
    }

    @Override
    public String resolveCsrfTokenValue(HttpServletRequest pedido, CsrfToken codigo) {
      return pedido.getHeader(codigo.getHeaderName());
    }
  }

  /** O código contra pedidos forjados: a página lê o cookie e devolve no cabeçalho. */
  @Bean
  CsrfTokenRepository codigos(@Value("${cca.cookie-seguro}") boolean seguro) {
    var c = CookieCsrfTokenRepository.withHttpOnlyFalse();
    c.setCookiePath("/");
    c.setCookieCustomizer(x -> x.secure(seguro).sameSite("Lax"));
    return c;
  }

  /** Impede o Spring de criar um usuário padrão com senha no registro. */
  @Bean
  AuthenticationManager nenhum() {
    return a -> {
      throw new IllegalStateException("a entrada é só por /api/sessao");
    };
  }
}
