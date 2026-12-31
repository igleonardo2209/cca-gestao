package br.com.cca.gestao.acesso.aplicacao;

import br.com.cca.gestao.acesso.dominio.Evento;
import br.com.cca.gestao.acesso.dominio.Usuario;
import br.com.cca.gestao.acesso.infra.UsuarioRepository;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Pede a senha de novo antes de uma ação delicada: quem encontrar o computador aberto não faz
 * sozinho. Errar conta para o bloqueio da conta.
 */
@Service
@Transactional(noRollbackFor = Falha.class)
public class Reautenticacao {
  private final UsuarioRepository usuarios;
  private final Senhas senhas;
  private final Tentativas tentativas;

  Reautenticacao(UsuarioRepository usuarios, Senhas senhas, Tentativas tentativas) {
    this.usuarios = usuarios;
    this.senhas = senhas;
    this.tentativas = tentativas;
  }

  /** Chame fora de outra transação: se ela fosse desfeita, o erro não contaria. */
  public void conferir(UsuarioAtual quem, String senha) {
    Usuario u = usuarios.travar(quem.id()).orElseThrow();
    conferir(quem, u, senha);
    u.zerarTentativas();
  }

  void conferir(UsuarioAtual quem, Usuario u, String senha) {
    if (!senhas.confere(senha, u.senhaHash()))
      throw errar(quem, u, Evento.SENHA_ERRADA, "senha_atual_incorreta");
  }

  Falha errar(UsuarioAtual quem, Usuario u, Evento evento, String codigo) {
    return tentativas.errar(u, evento, quem.aparelho())
        ? new Falha(401, "conta_bloqueada")
        : new Falha(400, codigo);
  }
}
