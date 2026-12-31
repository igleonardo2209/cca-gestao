package br.com.cca.gestao.monitoramento;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

@ExtendWith(OutputCaptureExtension.class)
class ErrosDasTelasTest extends ComServidor {
  private static Map<String, Object> erro(String campo, Object valor) {
    var m = new HashMap<String, Object>();
    m.put("tipo", "TypeError");
    m.put("tela", "/alunos/n/editar");
    m.put("onde", List.of("chunk-AB12_x.js:3:4567"));
    if (campo != null) m.put(campo, valor);
    return m;
  }

  @Test
  void oErroDaTelaFicaNoRegistroDoServidor(CapturedOutput saida) {
    Cliente c = como(Cargo.PROFESSOR);
    assertThat(c.pedir("POST", "/api/erros", erro(null, null)).status()).isEqualTo(204);
    assertThat(saida)
        .contains("ERRO_NA_TELA tipo=TypeError tela=/alunos/n/editar")
        .contains("cargo=PROFESSOR")
        .contains("chunk-AB12_x.js:3:4567");
  }

  @Test
  void textoLivreNaoEntraNoRegistro(CapturedOutput saida) {
    Cliente c = como(Cargo.PROFESSOR);
    for (var e :
        List.of(
            erro("tipo", "Bruno Sales"),
            erro("tela", "/alunos?busca=Bruno"),
            erro("tela", "/x\nERRO falso"),
            erro("codigo", "CPF 529.982.247-25"),
            erro("onde", List.of("Bruno Sales")),
            erro(
                "onde",
                List.of("a.js:1:1", "a.js:1:1", "a.js:1:1", "a.js:1:1", "a.js:1:1", "a.js:1:1")),
            erro("mensagem", "Bruno Sales")))
      assertThat(c.pedir("POST", "/api/erros", e).status()).as(e.toString()).isEqualTo(400);
    assertThat(saida).doesNotContain("ERRO_NA_TELA", "Bruno", "529.982");
  }

  @Test
  void quemNaoEntrouNaoEscreveNoRegistro() {
    assertThat(navegador().pedir("POST", "/api/erros", erro(null, null)).status()).isEqualTo(401);
  }
}
