package br.com.cca.gestao.compartilhado.seguranca;

import java.util.concurrent.ConcurrentHashMap;

/** Conta pedidos por minuto. Fica na memória: o sistema roda em um servidor só. */
public class LimiteDePedidos {
  private static final long JANELA = 60_000;
  private static final int MAX_CHAVES = 20_000;

  private record Conta(long inicio, int pedidos) {}

  private final ConcurrentHashMap<String, Conta> contas = new ConcurrentHashMap<>();
  private final int maximo;

  public LimiteDePedidos(int maximo) {
    this.maximo = maximo;
  }

  public boolean aceita(String chave) {
    return aceita(chave, System.currentTimeMillis());
  }

  boolean aceita(String chave, long agora) {
    if (contas.size() > MAX_CHAVES) contas.values().removeIf(c -> agora - c.inicio >= JANELA);
    return contas.compute(
                chave,
                (k, c) ->
                    c == null || agora - c.inicio >= JANELA
                        ? new Conta(agora, 1)
                        : new Conta(c.inicio, Math.min(c.pedidos, maximo) + 1))
            .pedidos
        <= maximo;
  }
}
