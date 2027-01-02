package br.com.cca.gestao.arquivos.aplicacao;

import br.com.cca.gestao.arquivos.infra.Antivirus;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import java.io.InputStream;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

/** O que todo arquivo enviado passa antes de ser guardado. */
@Component
class Triagem {
  private static final int MAX_NOME = 120;

  private final Antivirus antivirus;
  private final ApplicationEventPublisher eventos;

  Triagem(Antivirus antivirus, ApplicationEventPublisher eventos) {
    this.antivirus = antivirus;
    this.eventos = eventos;
  }

  void exigirLimpo(InputStream conteudo, UsuarioAtual quem) {
    switch (antivirus.conferir(conteudo)) {
      case LIMPO -> {}
      case PERIGOSO -> {
        eventos.publishEvent(new ArquivoPerigoso(quem.id(), quem.aparelho().nome()));
        throw new Falha(400, "arquivo_perigoso");
      }
      case FORA_DO_AR -> throw new Falha(503, "antivirus_fora");
    }
  }

  /** Só o nome, sem pasta nem caractere invisível. O fim fica, porque tem a extensão. */
  static String nome(String enviado) {
    String n =
        (enviado == null ? "" : enviado)
            .replaceAll("[\\p{Cntrl}\\p{Cf}]", "")
            .replaceAll("^.*[/\\\\]", "")
            .strip();
    return n.substring(Math.max(0, n.length() - MAX_NOME)).strip();
  }
}
