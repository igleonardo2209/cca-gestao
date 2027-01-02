package br.com.cca.gestao.notificacoes.aplicacao;

import java.util.ArrayDeque;
import java.util.Collection;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * As telas abertas agora, para o aviso chegar na hora (D16). Só diz que mudou: o conteúdo a tela
 * busca pelo caminho de sempre, que confere a sessão e as permissões.
 */
@Component
public class AoVivo {
  /** Abas de uma pessoa. Acima disso, a mais antiga é desligada. */
  static final int POR_PESSOA = 8;

  /** Uma tela aberta. */
  public interface Tela {
    void mudou();

    void fechar();
  }

  private final Map<Long, Deque<Tela>> telas = new HashMap<>();

  public void entrar(long usuario, Tela tela) {
    Tela sobra = null;
    synchronized (telas) {
      Deque<Tela> l = telas.computeIfAbsent(usuario, u -> new ArrayDeque<>());
      l.addLast(tela);
      if (l.size() > POR_PESSOA) sobra = l.removeFirst();
    }
    if (sobra != null) sobra.fechar();
  }

  public void sair(long usuario, Tela tela) {
    synchronized (telas) {
      Deque<Tela> l = telas.get(usuario);
      if (l == null) return;
      l.remove(tela);
      if (l.isEmpty()) telas.remove(usuario);
    }
  }

  /** Avisa depois de gravado: antes disso a tela não acharia nada. */
  void aoGravar(Collection<Long> usuarios) {
    Set<Long> quem = Set.copyOf(usuarios);
    if (!quem.isEmpty()) depoisDeGravar(() -> avisar(abertas(quem)));
  }

  /** O mesmo, para todas as telas abertas. */
  void aoGravar() {
    depoisDeGravar(() -> avisar(todas()));
  }

  private static void depoisDeGravar(Runnable avisar) {
    if (!TransactionSynchronizationManager.isSynchronizationActive()) {
      avisar.run();
      return;
    }
    TransactionSynchronizationManager.registerSynchronization(
        new TransactionSynchronization() {
          @Override
          public void afterCommit() {
            avisar.run();
          }
        });
  }

  /** Cada tela em uma linha própria: uma conexão lenta não segura quem gravou nem as outras. */
  private static void avisar(List<Tela> telas) {
    telas.forEach(t -> Thread.startVirtualThread(t::mudou));
  }

  public List<Tela> todas() {
    synchronized (telas) {
      return telas.values().stream().flatMap(Collection::stream).toList();
    }
  }

  private List<Tela> abertas(Set<Long> usuarios) {
    synchronized (telas) {
      return telas.entrySet().stream()
          .filter(e -> usuarios.contains(e.getKey()))
          .flatMap(e -> e.getValue().stream())
          .toList();
    }
  }
}
