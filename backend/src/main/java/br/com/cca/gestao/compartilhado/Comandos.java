package br.com.cca.gestao.compartilhado;

import java.io.FileDescriptor;
import java.io.FileOutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
class Comandos implements ApplicationRunner {
  private final List<Comando> todos;

  Comandos(List<Comando> todos) {
    this.todos = todos;
  }

  @Override
  public void run(ApplicationArguments args) throws Exception {
    List<String> soltos = args.getNonOptionArgs();
    if (soltos.isEmpty()) return;
    Comando c =
        todos.stream()
            .filter(x -> x.nome().equals(soltos.getFirst()))
            .findFirst()
            .orElseThrow(() -> new IllegalArgumentException("Comando desconhecido."));
    String resposta = c.executar(args);
    new PrintStream(new FileOutputStream(FileDescriptor.out), true, StandardCharsets.UTF_8)
        .println(resposta);
  }
}
