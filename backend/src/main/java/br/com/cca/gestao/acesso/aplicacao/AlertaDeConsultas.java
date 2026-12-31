package br.com.cca.gestao.acesso.aplicacao;

import br.com.cca.gestao.acesso.dominio.TipoAlerta;
import br.com.cca.gestao.acesso.infra.RegistroDeAcessos;
import br.com.cca.gestao.arquivos.aplicacao.ArquivoPerigoso;
import br.com.cca.gestao.compartilhado.auditoria.Consultas;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Component
class AlertaDeConsultas {
  private final RegistroDeAcessos acessos;

  AlertaDeConsultas(RegistroDeAcessos acessos) {
    this.acessos = acessos;
  }

  @EventListener
  void avisar(Consultas.Demais c) {
    acessos.alertar(TipoAlerta.MUITAS_CONSULTAS, c.usuarioId(), c.aparelho());
  }

  @EventListener
  void avisar(ArquivoPerigoso a) {
    acessos.alertar(TipoAlerta.ARQUIVO_PERIGOSO, a.usuarioId(), a.aparelho());
  }
}
