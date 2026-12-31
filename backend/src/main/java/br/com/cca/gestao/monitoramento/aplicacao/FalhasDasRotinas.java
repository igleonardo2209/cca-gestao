package br.com.cca.gestao.monitoramento.aplicacao;

import br.com.cca.gestao.compartilhado.erro.FalhaInterna;
import br.com.cca.gestao.compartilhado.erro.Rastro;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.task.ThreadPoolTaskSchedulerCustomizer;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** As rotinas rodam sem ninguém olhando: a falha delas também aparece para o administrador. */
@Configuration
class FalhasDasRotinas {
  private static final Logger LOG = LoggerFactory.getLogger(FalhasDasRotinas.class);

  @Bean
  ThreadPoolTaskSchedulerCustomizer avisarFalhaDeRotina(ApplicationEventPublisher eventos) {
    return s ->
        s.setErrorHandler(e -> {
          LOG.error("Rotina falhou: {}", Rastro.de(e));
          eventos.publishEvent(new FalhaInterna(e, "rotina automática", null));
        });
  }
}
