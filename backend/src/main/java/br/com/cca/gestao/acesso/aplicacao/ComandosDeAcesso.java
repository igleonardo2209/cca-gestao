package br.com.cca.gestao.acesso.aplicacao;

import br.com.cca.gestao.compartilhado.Comando;
import java.util.function.Function;
import org.springframework.boot.ApplicationArguments;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** {@code criar-direcao --nome= --email=} e {@code liberar-direcao --email=}. */
@Configuration
class ComandosDeAcesso {
  private record DaSenha(String nome, Function<ApplicationArguments, String> senha)
      implements Comando {
    @Override
    public String executar(ApplicationArguments args) {
      return "Senha provisória (só aparece agora): " + senha.apply(args);
    }
  }

  @Bean
  Comando criarDirecao(AcessoDoServidor acesso) {
    return new DaSenha(
        "criar-direcao",
        a -> acesso.criarDirecao(Comando.valor(a, "nome"), Comando.valor(a, "email")));
  }

  @Bean
  Comando liberarDirecao(AcessoDoServidor acesso) {
    return new DaSenha("liberar-direcao", a -> acesso.liberarDirecao(Comando.valor(a, "email")));
  }
}
