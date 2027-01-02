package br.com.cca.gestao;

import java.util.Set;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class Aplicacao {
  private static final Set<String> COMANDOS =
      Set.of("criar-direcao", "liberar-direcao", "fazer-backup", "ensaiar-backup", "abrir-backup");

  public static void main(String[] args) {
    var app = new SpringApplication(Aplicacao.class);
    if (args.length == 0 || !COMANDOS.contains(args[0])) {
      app.run(args);
      return;
    }
    // Um comando faz o trabalho e termina, sem abrir porta.
    app.setWebApplicationType(WebApplicationType.NONE);
    System.exit(SpringApplication.exit(app.run(args)));
  }
}
