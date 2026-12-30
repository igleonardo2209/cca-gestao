package br.com.cca.gestao.acesso.aplicacao;

import java.io.FileDescriptor;
import java.io.FileOutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/** {@code criar-direcao --nome= --email=} e {@code liberar-direcao --email=}. */
@Component
class Comandos implements ApplicationRunner {
  private final AcessoDoServidor acesso;

  Comandos(AcessoDoServidor acesso) {
    this.acesso = acesso;
  }

  @Override
  public void run(ApplicationArguments args) {
    List<String> soltos = args.getNonOptionArgs();
    if (soltos.isEmpty()) return;
    String senha =
        switch (soltos.getFirst()) {
          case "criar-direcao" -> acesso.criarDirecao(valor(args, "nome"), valor(args, "email"));
          case "liberar-direcao" -> acesso.liberarDirecao(valor(args, "email"));
          default -> throw new IllegalArgumentException("Comando desconhecido.");
        };
    // Direto no terminal, uma única vez: nunca passa pelo registro do sistema.
    new PrintStream(new FileOutputStream(FileDescriptor.out), true, StandardCharsets.UTF_8)
        .println("Senha provisória (só aparece agora): " + senha);
  }

  private static String valor(ApplicationArguments args, String nome) {
    List<String> v = args.getOptionValues(nome);
    if (v == null || v.isEmpty() || v.getFirst().isBlank())
      throw new IllegalArgumentException("Faltou --" + nome + "=");
    // Terminal sem acentos troca cada letra acentuada por este sinal, e o nome ficaria errado.
    if (v.getFirst().contains("\uFFFD"))
      throw new IllegalArgumentException(
          "Terminal sem acentos: rode com LC_ALL=C.UTF-8 na frente.");
    return v.getFirst();
  }
}
