package br.com.cca.gestao.acesso.api;

import br.com.cca.gestao.acesso.infra.Sessoes;
import br.com.cca.gestao.compartilhado.erro.Problema;
import br.com.cca.gestao.compartilhado.seguranca.LimiteDePedidos;
import jakarta.servlet.DispatcherType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configurers.CsrfConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CsrfFilter;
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
      @Value("${cca.limite-rede}") int limiteRede,
      @Value("${cca.limite-pessoa}") int limitePessoa) {
    var filtro =
        new SessaoFiltro(
            sessoes, cookies, new LimiteDePedidos(limiteRede), new LimiteDePedidos(limitePessoa));
    return http.addFilterBefore(filtro, CsrfFilter.class)
        .csrf(CsrfConfigurer::spa)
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
                .accessDeniedHandler((p, r, x) -> Problema.escrever(r, 403, "sem_permissao")))
        .authorizeHttpRequests(a ->
            // ASYNC é a volta de um pedido que já foi conferido: o canal de avisos ao fechar.
            a.dispatcherTypeMatchers(DispatcherType.ERROR, DispatcherType.ASYNC)
                .permitAll()
                .requestMatchers(HttpMethod.POST, "/api/sessao", "/api/sessao/codigo")
                .permitAll()
                .requestMatchers(HttpMethod.GET, "/actuator/health")
                .permitAll()
                .anyRequest()
                .authenticated())
        .build();
  }

  /** Impede o Spring de criar um usuário padrão com senha no registro. */
  @Bean
  AuthenticationManager nenhum() {
    return a -> {
      throw new IllegalStateException("a entrada é só por /api/sessao");
    };
  }
}
