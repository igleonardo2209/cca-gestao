package br.com.cca.gestao.acesso.aplicacao;

import br.com.cca.gestao.acesso.infra.Sessoes;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

@Configuration
@EnableScheduling
class Limpeza {
  private final Sessoes sessoes;

  Limpeza(Sessoes sessoes) {
    this.sessoes = sessoes;
  }

  @Scheduled(fixedDelayString = "PT10M", initialDelayString = "PT1M")
  void sessoesVencidas() {
    sessoes.limparVencidas();
  }
}
