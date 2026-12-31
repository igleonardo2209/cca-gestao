package br.com.cca.gestao.monitoramento.api;

import br.com.cca.gestao.compartilhado.seguranca.Autenticado;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * O que quebrou no navegador vai para o registro do servidor. Só entram formatos que não cabem um
 * nome nem uma linha falsa no registro: o tipo da falha, a tela sem números e as posições no
 * código.
 */
@RestController
class ErrosDasTelasController {
  private static final Logger LOG = LoggerFactory.getLogger(ErrosDasTelasController.class);

  record ErroDaTela(
      @NotNull @Pattern(regexp = "[A-Za-z]{1,40}") String tipo,
      @NotNull @Pattern(regexp = "/[a-z/-]{0,80}") String tela,
      @Pattern(regexp = "[a-z0-9_]{1,40}") String codigo,
      @Pattern(regexp = "[0-9a-f-]{36}") String correlacao,
      @NotNull @Size(max = 5)
          List<@NotNull @Pattern(regexp = "[\\w-]{1,60}\\.js:\\d{1,7}:\\d{1,7}") String> onde) {}

  @Autenticado(comSenhaPendente = true, naTv = true)
  @PostMapping("/api/erros")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void receber(@AuthenticationPrincipal UsuarioAtual quem, @Valid @RequestBody ErroDaTela e) {
    LOG.warn(
        "ERRO_NA_TELA tipo={} tela={} codigo={} pedido={} cargo={} aparelho={} onde={}",
        e.tipo(),
        e.tela(),
        e.codigo(),
        e.correlacao(),
        quem.cargo(),
        quem.aparelho().nome(),
        e.onde());
  }
}
