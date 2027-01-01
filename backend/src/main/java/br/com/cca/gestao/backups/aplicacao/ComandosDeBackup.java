package br.com.cca.gestao.backups.aplicacao;

import br.com.cca.gestao.backups.infra.Cofre;
import br.com.cca.gestao.compartilhado.Comando;
import java.io.IOException;
import java.nio.file.Path;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * {@code fazer-backup}, {@code ensaiar-backup} e {@code abrir-backup --banco= --pasta=
 * [--backup=]}: este último monta a cópia ao lado, em um banco e uma pasta vazios. A troca é feita
 * por quem opera o servidor.
 */
@Configuration
class ComandosDeBackup {
  private record Fazer(Backups backups) implements Comando {
    @Override
    public String nome() {
      return "fazer-backup";
    }

    @Override
    public String executar(ApplicationArguments args) {
      if (!backups.fazer(Backups.Tipo.MANUAL))
        throw new IllegalStateException("A cópia falhou. O motivo está no registro do servidor.");
      return "Cópia de segurança feita e conferida.";
    }
  }

  private record Ensaiar(Ensaios ensaios) implements Comando {
    @Override
    public String nome() {
      return "ensaiar-backup";
    }

    @Override
    public String executar(ApplicationArguments args) {
      if (!ensaios.ensaiar())
        throw new IllegalStateException("O ensaio falhou. O motivo está no registro do servidor.");
      return "A última cópia foi restaurada, conferida e descartada.";
    }
  }

  private record Abrir(Restaurador restaurador, Cofre cofre) implements Comando {
    @Override
    public String nome() {
      return "abrir-backup";
    }

    @Override
    public String executar(ApplicationArguments args) throws IOException, SQLException {
      String banco = Comando.valor(args, "banco");
      Path pasta = Path.of(Comando.valor(args, "pasta")).toAbsolutePath().normalize();
      String nome =
          args.containsOption("backup") ? Comando.valor(args, "backup") : cofre.maisNovo();
      cofre.exigirVazia(pasta);
      Conteudo c = restaurador.restaurar(nome, banco);
      // Um anexo perdido não impede o resto de voltar.
      List<String> perdidos = new ArrayList<>(c.fora());
      for (String chave : Restaurador.dentro(c))
        if (!cofre.devolver(chave, pasta)) perdidos.add(chave);
      return "Cópia de "
          + c.inicio()
          + " aberta e conferida em "
          + banco
          + " e "
          + pasta
          + ".\nAnexos e fotos que não voltaram: "
          + perdidos
          + "\nAnonimizar de novo depois da troca, alunos: "
          + restaurador.aRefazer("aluno", banco)
          + ", responsáveis: "
          + restaurador.aRefazer("responsavel", banco);
    }
  }

  @Bean
  Comando fazerBackup(Backups backups) {
    return new Fazer(backups);
  }

  @Bean
  Comando ensaiarBackup(Ensaios ensaios) {
    return new Ensaiar(ensaios);
  }

  @Bean
  Comando abrirBackup(Restaurador restaurador, Cofre cofre) {
    return new Abrir(restaurador, cofre);
  }
}
