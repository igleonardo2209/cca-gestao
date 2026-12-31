package br.com.cca.gestao.compartilhado.erro;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

/** Toda falha vira {@link Problema}. O detalhe técnico fica no registro, nunca na resposta. */
@RestControllerAdvice
class TratadorDeErros {
  private static final Logger LOG = LoggerFactory.getLogger(TratadorDeErros.class);

  @ExceptionHandler
  ResponseEntity<Problema> prevista(Falha f) {
    return responder(Problema.de(f.status(), f.codigo(), f.dados()));
  }

  @ExceptionHandler({
    HttpMessageNotReadableException.class,
    MethodArgumentTypeMismatchException.class
  })
  ResponseEntity<Problema> ilegivel(Exception e) {
    return responder(Problema.de(400, "dados_invalidos", null));
  }

  @ExceptionHandler
  ResponseEntity<Problema> grande(MaxUploadSizeExceededException e) {
    return responder(Problema.de(400, "arquivo_grande", null));
  }

  /** Duas gravações ao mesmo tempo: a segunda recarrega e decide de novo. */
  @ExceptionHandler({DataIntegrityViolationException.class, ConcurrencyFailureException.class})
  ResponseEntity<Problema> conflito(Exception e) {
    LOG.warn("Conflito ao gravar: {}", Rastro.de(e));
    return responder(Problema.de(409, "conflito", null));
  }

  /** A pessoa fechou a aba antes da resposta: não há a quem responder nem o que registrar. */
  @ExceptionHandler
  void saiu(AsyncRequestNotUsableException e) {}

  @ExceptionHandler
  ResponseEntity<Problema> outra(Exception e) {
    HttpStatusCode status =
        e instanceof ErrorResponse r ? r.getStatusCode() : HttpStatusCode.valueOf(500);
    if (status.is5xxServerError()) LOG.error("Falha inesperada: {}", Rastro.de(e));
    return responder(Problema.de(status.value(), codigo(status.value()), null));
  }

  static String codigo(int status) {
    return switch (status) {
      case 401 -> "sessao_expirada";
      case 403 -> "sem_permissao";
      case 404, 405 -> "nao_encontrado";
      case 409 -> "conflito";
      case 429 -> "muitas_tentativas";
      default -> status < 500 ? "dados_invalidos" : "servidor";
    };
  }

  private static ResponseEntity<Problema> responder(Problema p) {
    return ResponseEntity.status(p.status())
        .contentType(MediaType.parseMediaType(Problema.TIPO))
        .body(p);
  }
}
