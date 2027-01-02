package br.com.cca.gestao.acesso.aplicacao;

import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.equipe.aplicacao.GuardaDaEquipe;
import org.springframework.stereotype.Component;

/** Desligar a pessoa na ficha também corta o acesso dela. */
@Component
class AcessoDeQuemSai implements GuardaDaEquipe {
  private final Usuarios usuarios;

  AcessoDeQuemSai(Usuarios usuarios) {
    this.usuarios = usuarios;
  }

  @Override
  public void conferir(Mudanca m, UsuarioAtual quem) {
    if (m.saiu()) usuarios.pessoaVaiSair(m.colaboradorId(), quem);
  }
}
