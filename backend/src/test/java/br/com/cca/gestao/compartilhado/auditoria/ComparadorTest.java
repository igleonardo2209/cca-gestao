package br.com.cca.gestao.compartilhado.auditoria;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class ComparadorTest {
  @SuppressWarnings("unused")
  private static class Ficha {
    String nome;
    @Sigiloso String endereco;

    @Sigiloso("senha")
    String senhaHash;

    @Mascarado(Mascarado.Tipo.CPF)
    String cpf;

    @Mascarado(Mascarado.Tipo.TELEFONE)
    String telefone;

    @ForaDaAuditoria("teste")
    int versao;

    List<String> itens;
  }

  private static CampoAuditado comparar(String campo, Object de, Object para) throws Exception {
    return Comparador.comparar(Ficha.class.getDeclaredField(campo), de, para);
  }

  @Test
  void guardaSoOQuePodeFicarEscrito() throws Exception {
    assertThat(comparar("nome", "A", "B")).isEqualTo(new CampoAuditado("nome", "A", "B", null));
    assertThat(comparar("nome", "A", "A")).isNull();
    assertThat(comparar("versao", 1, 2)).isNull();
    assertThat(comparar("endereco", "Rua A", "Rua B"))
        .isEqualTo(new CampoAuditado("endereco", null, null, true));
    assertThat(comparar("senhaHash", "x", "y").campo()).isEqualTo("senha");
    assertThat(comparar("cpf", null, "12345678901"))
        .isEqualTo(new CampoAuditado("cpf", null, "•••.•••.•••-01", null));
    assertThat(comparar("telefone", "11999990000", "11999991234").para()).isEqualTo("••••-••34");
    assertThat(comparar("nome", "A", "x".repeat(200)).oculto()).isTrue();
    assertThat(comparar("itens", List.of("a", "b"), List.of("b", "c")))
        .isEqualTo(new CampoAuditado("itens", "a", "c", null));
  }
}
