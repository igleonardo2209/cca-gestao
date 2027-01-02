package br.com.cca.gestao.compartilhado.seguranca;

import java.util.concurrent.ConcurrentHashMap;

/** Conta pedidos por minuto. Fica na memória: o sistema roda em um servidor só. */
public class LimiteDePedidos {
  private static final long JANELA = 60_000;
  private static final int MAX_CHAVES = 20_000;

  /** Percorrer a lista inteira a cada pedido seria trabalho de graça para quem ataca. */
  private static final long FOLGA = 1_000;

  private record Conta(long inicio, int pedidos) {}

  private final ConcurrentHashMap<String, Conta> contas = new ConcurrentHashMap<>();
  private final int maximo;
  private volatile long limpeza;

  public LimiteDePedidos(int maximo) {
    this.maximo = maximo;
  }

  public boolean aceita(String chave) {
    return aceita(chave, System.currentTimeMillis());
  }

  boolean aceita(String chave, long agora) {
    if (contas.size() > MAX_CHAVES && agora - limpeza >= FOLGA) limpar(agora);
    return contas.compute(
                chave,
                (k, c) ->
                    c == null || agora - c.inicio >= JANELA
                        ? new Conta(agora, 1)
                        : new Conta(c.inicio, Math.min(c.pedidos, maximo) + 1))
            .pedidos
        <= maximo;
  }

  private void limpar(long agora) {
    limpeza = agora;
    contas.values().removeIf(c -> agora - c.inicio >= JANELA);
    // Endereços demais em um minuto: recomeçar a conta é melhor do que ficar sem memória.
    if (contas.size() > 5 * MAX_CHAVES) contas.clear();
  }

  int chaves() {
    return contas.size();
  }
}
