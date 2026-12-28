package br.com.cca.gestao.compartilhado.erro;

import br.com.cca.gestao.compartilhado.seguranca.Publico;
import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.boot.webmvc.error.ErrorController;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Substitui a página de erro padrão, que mostraria detalhes do servidor. */
@RestController
class ErroController implements ErrorController {
  @Publico
  @RequestMapping("/error")
  ResponseEntity<Problema> erro(HttpServletRequest pedido) {
    int status =
        pedido.getAttribute(RequestDispatcher.ERROR_STATUS_CODE) instanceof Integer s ? s : 404;
    return ResponseEntity.status(status)
        .contentType(MediaType.parseMediaType(Problema.TIPO))
        .body(Problema.de(status, TratadorDeErros.codigo(status), null));
  }
}
