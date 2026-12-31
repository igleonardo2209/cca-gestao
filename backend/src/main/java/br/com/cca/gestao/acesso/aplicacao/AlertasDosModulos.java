package br.com.cca.gestao.acesso.aplicacao;

import br.com.cca.gestao.acesso.dominio.TipoAlerta;
import br.com.cca.gestao.acesso.infra.RegistroDeAcessos;
import br.com.cca.gestao.arquivos.aplicacao.ArquivoPerigoso;
import br.com.cca.gestao.compartilhado.auditoria.Consultas;
import br.com.cca.gestao.compartilhado.seguranca.ProblemaNoBackup;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Component
class AlertasDosModulos {
  private final RegistroDeAcessos acessos;

  AlertasDosModulos(RegistroDeAcessos acessos) {
    this.acessos = acessos;
  }

  @EventListener
  void avisar(Consultas.Demais c) {
    acessos.alertar(TipoAlerta.MUITAS_CONSULTAS, c.usuarioId(), c.aparelho());
  }

  @EventListener
  void avisar(ProblemaNoBackup p) {
    acessos.alertar(TipoAlerta.BACKUP_FALHOU, null, null);
  }

  @EventListener
  void avisar(ArquivoPerigoso a) {
    acessos.alertar(TipoAlerta.ARQUIVO_PERIGOSO, a.usuarioId(), a.aparelho());
  }
}
