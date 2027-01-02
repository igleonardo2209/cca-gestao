package br.com.cca.gestao.compartilhado.memoria;

import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;
import org.springframework.transaction.TransactionExecution;
import org.springframework.transaction.TransactionExecutionListener;

/**
 * Guarda as contas da escola inteira, que são caras e iguais para muita gente: quando todos entram
 * ao mesmo tempo, uma pessoa calcula e as outras esperam por ela. Qualquer gravação confirmada no
 * banco descarta tudo, então ninguém vê número antigo. Vale porque o sistema roda em um servidor
 * só.
 */
@Component
public class Memoria implements TransactionExecutionListener {
  /** Gravações constantes que não mudam nenhuma conta guardada aqui. */
  private static final List<String> SEM_EFEITO =
      List.of(
          "br.com.cca.gestao.acesso.infra.Sessoes.",
          "br.com.cca.gestao.acesso.aplicacao.Entrada.",
          "br.com.cca.gestao.acesso.aplicacao.Tentativas.",
          "br.com.cca.gestao.compartilhado.auditoria.Consultas.",
          "br.com.cca.gestao.notificacoes.");

  /** Só para o caso de alguém mexer no banco por fora do sistema. */
  private static final Duration VALIDADE = Duration.ofMinutes(10);

  private static final int MAXIMO = 200;

  /**
   * @param permissoes o que a pessoa pode decide o que ela vê
   * @param dono de quem são as turmas, para quem só alcança as próprias; 0 para os outros
   */
  private record Chave(
      String conta, Map<String, Alcance> permissoes, long dono, Object filtro, LocalDate dia) {}

  private record Guardado(long versao, long ate, CompletableFuture<Object> valor) {}

  private final AtomicLong versao = new AtomicLong();
  private final Map<Chave, Guardado> guardados = new ConcurrentHashMap<>();

  /**
   * @param conta nome único de quem chama
   * @param filtro o que mais muda o resultado; precisa ter {@code equals}
   * @param calcular devolve algo que ninguém altera depois
   */
  @SuppressWarnings("unchecked")
  public <T> T de(String conta, UsuarioAtual quem, Object filtro, Supplier<T> calcular) {
    boolean soAsDela = quem.permissoes().containsValue(Alcance.PROPRIAS_TURMAS);
    var chave =
        new Chave(
            conta, quem.permissoes(), soAsDela ? quem.colaboradorId() : 0, filtro, Datas.hoje());
    // Lida antes de calcular: se alguém gravar no meio, o resultado já nasce vencido.
    long agora = versao.get();
    if (guardados.size() > MAXIMO) guardados.values().removeIf(g -> !vale(g, agora));
    var meu =
        new Guardado(
            agora, System.nanoTime() + VALIDADE.toNanos(), new CompletableFuture<Object>());
    Guardado g = guardados.compute(chave, (k, v) -> v != null && vale(v, agora) ? v : meu);
    if (g == meu) {
      try {
        T valor = calcular.get();
        meu.valor.complete(valor);
        return valor;
      } catch (RuntimeException | Error e) {
        guardados.remove(chave, meu);
        meu.valor.completeExceptionally(e);
        throw e;
      }
    }
    try {
      return (T) g.valor.join();
    } catch (CompletionException e) {
      // A conta da outra pessoa falhou: esta tenta por si.
      return calcular.get();
    }
  }

  private static boolean vale(Guardado g, long versao) {
    return g.versao >= versao && g.ate - System.nanoTime() > 0;
  }

  @Override
  public void afterCommit(TransactionExecution t, Throwable falha) {
    if (t.isReadOnly() || !t.isNewTransaction()) return;
    String nome = t.getTransactionName();
    if (SEM_EFEITO.stream().noneMatch(nome::startsWith)) esquecer();
  }

  public void esquecer() {
    versao.incrementAndGet();
  }
}
