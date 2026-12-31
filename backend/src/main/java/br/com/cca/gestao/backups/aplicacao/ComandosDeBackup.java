package br.com.cca.gestao.backups.aplicacao;

import br.com.cca.gestao.backups.infra.Cofre;
import br.com.cca.gestao.compartilhado.Comando;
import java.io.IOException;
import java.nio.file.Path;
import java.sql.SQLException;
import org.springframework.boot.ApplicationArguments;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * {@code ensaiar-backup} e {@code abrir-backup --banco= --pasta= [--backup=]}: este último monta a
 * cópia ao lado, em um banco e uma pasta vazios. A troca é feita por quem opera o servidor.
 */
@Configuration
class ComandosDeBackup {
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
      for (String chave : Restaurador.dentro(c)) cofre.devolver(chave, pasta);
      return "Cópia de "
          + c.inicio()
          + " aberta e conferida em "
          + banco
          + " e "
          + pasta
          + ".\nArquivos que não estavam nela: "
          + c.fora().size()
          + "\nAnonimizar de novo depois da troca, alunos: "
          + restaurador.aRefazer("aluno", banco)
          + ", responsáveis: "
          + restaurador.aRefazer("responsavel", banco);
    }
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
