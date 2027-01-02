package br.com.cca.gestao.acesso.aplicacao;

import br.com.cca.gestao.acesso.dominio.Usuario;
import br.com.cca.gestao.acesso.infra.Sessoes;
import br.com.cca.gestao.acesso.infra.UsuarioRepository;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.equipe.aplicacao.Pessoa;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Primeiro acesso e emergência, só para quem já está dentro do servidor. */
@Service
@Transactional
public class AcessoDoServidor {
  private static final String POR = "Servidor";

  private final UsuarioRepository usuarios;
  private final Equipe equipe;
  private final Sessoes sessoes;
  private final Movimentos movimentos;
  private final Senhas senhas;
  private final SegundaEtapa segundaEtapa;
  private final Avisos avisos;

  AcessoDoServidor(
      UsuarioRepository usuarios,
      Equipe equipe,
      Sessoes sessoes,
      Movimentos movimentos,
      Senhas senhas,
      SegundaEtapa segundaEtapa,
      Avisos avisos) {
    this.avisos = avisos;
    this.usuarios = usuarios;
    this.equipe = equipe;
    this.sessoes = sessoes;
    this.movimentos = movimentos;
    this.senhas = senhas;
    this.segundaEtapa = segundaEtapa;
  }

  /** Só enquanto não há ninguém da direção. Devolve a senha provisória. */
  public String criarDirecao(String nome, String email) {
    if (!usuarios.findByCargoIn(Usuarios.COM_ACESSO_TOTAL).isEmpty())
      throw new IllegalArgumentException("Já existe acesso da direção. Use liberar-direcao.");
    String limpo = email.trim().toLowerCase(Locale.ROOT);
    Pessoa p = equipe.cadastrarFuncionario(nome.trim(), limpo, "DIRECAO");
    String senha = Senhas.provisoria();
    Usuario u =
        usuarios.saveAndFlush(new Usuario(p.id(), Cargo.DIRECAO, limpo, "", senhas.resumir(senha)));
    movimentos.anotar(
        Movimentos.Ficha.USUARIO,
        u.id(),
        "ACESSO_CRIADO",
        Map.of("cargo", Cargo.DIRECAO.name()),
        POR);
    return senha;
  }

  /** Desbloqueia, reativa, desliga as duas etapas e dá senha provisória nova. */
  public String liberarDirecao(String email) {
    Usuario u =
        usuarios
            .travarPorLogin(email.trim().toLowerCase(Locale.ROOT))
            .filter(x -> x.cargo().total())
            .orElseThrow(
                () -> new IllegalArgumentException("Não há acesso da direção com esse e-mail."));
    String senha = Senhas.provisoria();
    u.definirSenha(senhas.resumir(senha), true);
    u.desbloquear();
    avisos.darBaixa(Tentativas.chaveDaConta(u.colaboradorId()));
    u.ativar(true);
    segundaEtapa.desligar(u);
    sessoes.encerrarTodas(u.id(), 0);
    movimentos.anotar(Movimentos.Ficha.USUARIO, u.id(), "ACESSO_SENHA", Map.of(), POR);
    return senha;
  }
}
