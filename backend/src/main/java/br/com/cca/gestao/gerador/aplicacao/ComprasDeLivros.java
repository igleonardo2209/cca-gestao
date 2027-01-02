package br.com.cca.gestao.gerador.aplicacao;

import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.gerador.dominio.PedidoDeLivro;
import br.com.cca.gestao.gerador.infra.PedidoDeLivroRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Porta dos pedidos de livro já pagos. Quem chama confere se o aluno precisa do livro. */
@Service
@Transactional
public class ComprasDeLivros {
  /**
   * @param valor em centavos
   * @param data do pedido
   */
  public record Compra(
      long id,
      long alunoId,
      long livroId,
      int valor,
      String pagador,
      String forma,
      LocalDate data) {
    /** Sem dado pessoal em registro que imprima o objeto. */
    @Override
    public String toString() {
      return "Compra[" + id + "]";
    }
  }

  public record Enviado(int valor, String pagador, String forma, String data) {
    PedidoDeLivro.Pagamento valido() {
      Falha.exigir(PedidoDeLivro.Forma.existe(forma));
      return new PedidoDeLivro.Pagamento(
          valor, pagador.strip(), PedidoDeLivro.Forma.valueOf(forma), Datas.obrigatoria(data));
    }

    @Override
    public String toString() {
      return "Enviado[…]";
    }
  }

  private final PedidoDeLivroRepository pedidos;
  private final Fila fila;

  ComprasDeLivros(PedidoDeLivroRepository pedidos, Fila fila) {
    this.pedidos = pedidos;
    this.fila = fila;
  }

  /** Da mais nova para a mais antiga. */
  @Transactional(readOnly = true)
  public List<Compra> todas() {
    return pedidos.findByPedidoEmIsNotNullOrderByPedidoEmDescIdDesc().stream()
        .map(ComprasDeLivros::compra)
        .toList();
  }

  /** O livro que já estava na folha do gerador, sem pagamento, é completado: não vira outro. */
  public void registrar(long alunoId, long livroId, Enviado e, UsuarioAtual quem) {
    PedidoDeLivro.Pagamento pagamento = e.valido();
    PedidoDeLivro p =
        pedidos
            .findFirstByAlunoIdAndLivroIdAndPedidoEmIsNullOrderByIdDesc(alunoId, livroId)
            .orElseGet(() ->
                new PedidoDeLivro(
                    new PedidoDeLivro.Dados(alunoId, livroId, null, null),
                    quem.colaboradorId(),
                    quem.nome(),
                    Instant.now().truncatedTo(ChronoUnit.MILLIS)));
    p.pagar(pagamento);
    pedidos.saveAndFlush(p);
  }

  /** Livro que já chegou não vira outro. */
  public void corrigir(long id, long livroId, Enviado e) {
    fila.entrar();
    PedidoDeLivro p = achar(id);
    if (p.dados().livroId() != livroId) {
      conferirChegada(p);
      if (pedidos.existsByAlunoIdAndLivroIdAndPedidoEmIsNotNull(p.dados().alunoId(), livroId))
        throw new Falha(409, "livro_ja_solicitado");
      p.trocarLivro(livroId);
    }
    p.pagar(e.valido());
    pedidos.flush();
  }

  /** O livro que já chegou não volta a ser "a solicitar". */
  public void desfazer(long id) {
    fila.entrar();
    PedidoDeLivro p = achar(id);
    conferirChegada(p);
    pedidos.delete(p);
    pedidos.flush();
  }

  private static void conferirChegada(PedidoDeLivro p) {
    if (p.dados().chegada() != null || p.dados().entrega() != null)
      throw new Falha(409, "livro_chegou");
  }

  private PedidoDeLivro achar(long id) {
    return pedidos
        .findById(id)
        .filter(p -> p.pagamento() != null)
        .orElseThrow(Falha::naoEncontrado);
  }

  private static Compra compra(PedidoDeLivro p) {
    PedidoDeLivro.Pagamento g = p.pagamento();
    return new Compra(
        p.id(),
        p.dados().alunoId(),
        p.dados().livroId(),
        g.valor(),
        g.pagador(),
        g.forma().name(),
        g.data());
  }
}
