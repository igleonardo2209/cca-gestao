package br.com.cca.gestao.acesso.aplicacao;

import br.com.cca.gestao.acesso.infra.ConsultaSeguranca;
import br.com.cca.gestao.acesso.infra.Sessoes;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Página de segurança: alertas, acessos, sessões e auditoria. */
@Service
@Transactional
public class PainelSeguranca {
  public record Painel(
      List<ConsultaSeguranca.Alerta> alertas,
      long usuarios,
      long comDoisFatores,
      long bloqueadas,
      long sessoes) {}

  private final ConsultaSeguranca consulta;
  private final Sessoes sessoes;

  PainelSeguranca(ConsultaSeguranca consulta, Sessoes sessoes) {
    this.consulta = consulta;
    this.sessoes = sessoes;
  }

  @Transactional(readOnly = true)
  public Painel painel(UsuarioAtual quem) {
    var n = consulta.numeros();
    return new Painel(
        consulta.alertas(), n.usuarios(), n.comDoisFatores(), n.bloqueadas(), sessoes(quem).size());
  }

  @Transactional(readOnly = true)
  public List<ConsultaSeguranca.Acesso> acessos() {
    return consulta.acessos();
  }

  @Transactional(readOnly = true)
  public List<ConsultaSeguranca.Auditado> auditoria() {
    return consulta.auditoria();
  }

  @Transactional(readOnly = true)
  public List<Sessoes.Aberta> sessoes(UsuarioAtual quem) {
    return sessoes.abertas(null, quem.sessaoId());
  }

  public List<Sessoes.Aberta> encerrar(long sessaoId, UsuarioAtual quem) {
    if (sessaoId == quem.sessaoId()) throw new Falha(409, "sessao_atual");
    if (!sessoes.encerrarUma(sessaoId, 0)) throw Falha.naoEncontrado();
    return sessoes(quem);
  }

  public ConsultaSeguranca.Alerta tratar(long id, String conclusao, UsuarioAtual quem) {
    consulta.alerta(id).orElseThrow(Falha::naoEncontrado);
    if (!consulta.tratar(id, quem.id(), conclusao.trim())) throw new Falha(409, "alerta_tratado");
    return consulta.alerta(id).orElseThrow();
  }
}
