package br.com.cca.gestao.compartilhado.seguranca;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
class WebConfig implements WebMvcConfigurer {
  private final ConferePermissao confere;

  WebConfig(ConferePermissao confere) {
    this.confere = confere;
  }

  @Override
  public void addInterceptors(InterceptorRegistry registro) {
    registro.addInterceptor(confere);
  }
}
