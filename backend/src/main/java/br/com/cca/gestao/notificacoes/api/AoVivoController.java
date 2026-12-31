package br.com.cca.gestao.notificacoes.api;

import br.com.cca.gestao.compartilhado.seguranca.Autenticado;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.notificacoes.aplicacao.AoVivo;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** O canal que avisa a tela na hora (D16). Não leva conteúdo: só "mudou". */
@RestController
class AoVivoController {
  /** O navegador liga de novo sozinho, e aí a sessão é conferida outra vez. */
  private static final Duration DURACAO = Duration.ofMinutes(5);

  private final AoVivo aoVivo;

  AoVivoController(AoVivo aoVivo) {
    this.aoVivo = aoVivo;
  }

  @Autenticado
  @GetMapping(path = "/api/notificacoes/ao-vivo", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
  SseEmitter ligar(@AuthenticationPrincipal UsuarioAtual quem, HttpServletResponse resposta) {
    // Sem isto, um proxy pode juntar os avisos e entregar todos de uma vez.
    resposta.setHeader("X-Accel-Buffering", "no");
    SseEmitter canal = new SseEmitter(DURACAO.toMillis());
    Canal tela = new Canal(canal, aoVivo, quem.id());
    canal.onTimeout(canal::complete);
    canal.onError(e -> tela.sair());
    canal.onCompletion(tela::sair);
    aoVivo.entrar(quem.id(), tela);
    tela.mandar(SseEmitter.event().comment("ligado").reconnectTime(3000));
    return canal;
  }

  /** Conexão parada é cortada no caminho, e só escrevendo se descobre quem já saiu. */
  @Scheduled(fixedDelayString = "PT25S")
  void manter() {
    for (AoVivo.Tela t : aoVivo.todas())
      Thread.startVirtualThread(() -> ((Canal) t).mandar(SseEmitter.event().comment("")));
  }

  /** Ao desligar, o servidor não espera por canais abertos. */
  @EventListener(ContextClosedEvent.class)
  void desligar() {
    aoVivo.todas().forEach(AoVivo.Tela::fechar);
  }

  private record Canal(SseEmitter emissor, AoVivo aoVivo, long pessoa) implements AoVivo.Tela {
    @Override
    public void mudou() {
      mandar(SseEmitter.event().name("mudou").data(""));
    }

    @Override
    public void fechar() {
      emissor.complete();
    }

    void sair() {
      aoVivo.sair(pessoa, this);
    }

    void mandar(SseEmitter.SseEventBuilder evento) {
      try {
        emissor.send(evento);
      } catch (IOException | IllegalStateException e) {
        // A pessoa fechou a aba: sai da lista já. O pedido quem encerra é o servidor; encerrar
        // também
        // daqui faria os dois ao mesmo tempo.
        sair();
      }
    }
  }
}
