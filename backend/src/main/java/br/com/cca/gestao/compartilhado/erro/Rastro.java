package br.com.cca.gestao.compartilhado.erro;

import java.util.Arrays;
import java.util.stream.Collectors;

/** Descreve uma falha sem a mensagem dela, que pode citar nome, CPF ou endereço. */
public final class Rastro {
  private static final int LINHAS = 12;
  private static final int CAUSAS = 5;

  private Rastro() {}

  public static String de(Throwable erro) {
    StringBuilder texto = new StringBuilder();
    Throwable e = erro;
    for (int i = 0; e != null && i < CAUSAS; i++, e = e.getCause())
      texto
          .append(i == 0 ? "" : " <- ")
          .append(e.getClass().getName())
          .append(
              Arrays.stream(e.getStackTrace())
                  .limit(LINHAS)
                  .map(l -> l.getClassName() + ":" + l.getLineNumber())
                  .collect(Collectors.joining(" ", " [", "]")));
    return texto.toString();
  }
}
