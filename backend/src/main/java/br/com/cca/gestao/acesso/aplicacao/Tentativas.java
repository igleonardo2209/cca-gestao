package br.com.cca.gestao.acesso.aplicacao;

import br.com.cca.gestao.acesso.dominio.Evento;
import br.com.cca.gestao.acesso.dominio.TipoAlerta;
import br.com.cca.gestao.acesso.dominio.Usuario;
import br.com.cca.gestao.acesso.infra.RegistroDeAcessos;
import br.com.cca.gestao.acesso.infra.Sessoes;
import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.AcessoNegado;
import br.com.cca.gestao.compartilhado.seguranca.Aparelho;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import java.util.Map;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Conta erros e recusas, bloqueia e alerta. */
@Component
class Tentativas {
  /**
   * Mesmo aparelho e mesma rede, somando todas as contas: barra quem testa uma senha em muitas
   * pessoas.
   */
  private static final int MAX_POR_APARELHO = 10;

  /** A escola inteira sai pela mesma rede, por isso o limite é maior. */
  private static final int MAX_POR_REDE = 30;

  private static final int MAX_NEGADOS = 5;

  private final RegistroDeAcessos acessos;
  private final Sessoes sessoes;
  private final Equipe equipe;
  private final Avisos avisos;

  Tentativas(RegistroDeAcessos acessos, Sessoes sessoes, Equipe equipe, Avisos avisos) {
    this.avisos = avisos;
    this.equipe = equipe;
    this.acessos = acessos;
    this.sessoes = sessoes;
  }

  void conferirRitmo(Aparelho de) {
    acessos.enfileirar(de);
    if (acessos.errosDoAparelho(de) < MAX_POR_APARELHO && acessos.errosDaRede(de) < MAX_POR_REDE)
      return;
    acessos.alertar(TipoAlerta.RAJADA_LOGIN, null, de.nome());
    throw new Falha(429, "muitas_tentativas");
  }

  /** Soma um erro à conta e, na quinta vez, bloqueia. Devolve se bloqueou agora. */
  boolean errar(Usuario u, Evento evento, Aparelho de) {
    acessos.anotar(evento, u.id(), de);
    if (!u.errou()) return false;
    sessoes.encerrarTodas(u.id(), 0);
    acessos.anotar(Evento.CONTA_BLOQUEADA, u.id(), de);
    acessos.alertar(TipoAlerta.CONTA_BLOQUEADA, u.id(), null);
    long pessoa = u.colaboradorId();
    avisos.aQuemPode(
        "usuarios:ver",
        new Aviso(
            Aviso.Tipo.REGISTRO,
            "CONTA_BLOQUEADA",
            Map.of("nome", equipe.achar(pessoa).orElseThrow().nome()),
            "/usuarios/" + pessoa,
            chaveDaConta(pessoa)),
        null);
    return true;
  }

  /** Passado o tempo do bloqueio, a conta volta sozinha. */
  void retomar(Usuario u) {
    if (!u.bloqueioVencido()) return;
    u.desbloquear();
    avisos.darBaixa(chaveDaConta(u.colaboradorId()));
  }

  static String chaveDaConta(long colaboradorId) {
    return "conta:" + colaboradorId;
  }

  /** A tela não oferece o que o cargo não pode: insistir é estranho. */
  @EventListener
  @Transactional
  public void negado(AcessoNegado e) {
    acessos.anotar(Evento.NEGADO, e.quem().id(), e.quem().aparelho(), e.rota());
    if (acessos.negadosRecentes(e.quem().id()) >= MAX_NEGADOS)
      acessos.alertar(TipoAlerta.ACESSOS_NEGADOS, e.quem().id(), null);
  }
}
