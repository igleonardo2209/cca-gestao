package br.com.cca.gestao.arquivos.aplicacao;

import br.com.cca.gestao.arquivos.infra.Armazem;
import java.io.IOException;
import java.nio.file.Path;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

/** Os arquivos em disco, para a cópia de segurança. Saem como estão: cifrados. */
@Service
public class ArquivosGuardados {
  /** Tudo o que o sistema usa do disco. Módulo que guardar arquivo em outra tabela entra aqui. */
  public static final String CHAVES =
      "SELECT chave FROM (SELECT chave FROM arquivo UNION SELECT chave FROM foto) c";

  private final Armazem armazem;
  private final JdbcClient banco;

  ArquivosGuardados(Armazem armazem, JdbcClient banco) {
    this.armazem = armazem;
    this.banco = banco;
  }

  /** Devolve {@code false} se o arquivo não está no disco ou não abre mais. */
  public boolean copiar(String chave, Path destino) throws IOException {
    return armazem.copiar(chave, destino);
  }

  /** Pode ter sido apagado por alguém enquanto a cópia andava. */
  public boolean emUso(String chave) {
    return banco
        .sql("SELECT EXISTS (" + CHAVES + " WHERE chave = ?)")
        .param(chave)
        .query(Boolean.class)
        .single();
  }
}
