package br.com.cca.gestao.acesso.aplicacao;

import br.com.cca.gestao.acesso.dominio.Evento;
import br.com.cca.gestao.acesso.dominio.Preferencias;
import br.com.cca.gestao.acesso.dominio.Usuario;
import br.com.cca.gestao.acesso.infra.Credenciais;
import br.com.cca.gestao.acesso.infra.RegistroDeAcessos;
import br.com.cca.gestao.acesso.infra.Sessoes;
import br.com.cca.gestao.acesso.infra.UsuarioRepository;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** O que a pessoa faz na própria conta. Errar a senha aqui também conta para o bloqueio. */
@Service
@Transactional(noRollbackFor = Falha.class)
public class MinhaConta {
  /**
   * @param reservas quantos códigos de reserva ainda não foram usados
   */
  public record Seguranca(boolean doisFatores, int reservas, List<Sessoes.Aberta> sessoes) {}

  public record Chave(String segredo, String uri) {}

  public record Reservas(List<String> reservas) {}

  private final UsuarioRepository usuarios;
  private final Sessoes sessoes;
  private final RegistroDeAcessos acessos;
  private final Credenciais credenciais;
  private final Tentativas tentativas;
  private final Senhas senhas;
  private final SegundaEtapa segundaEtapa;
  private final Configuracoes configuracoes;

  MinhaConta(
      UsuarioRepository usuarios,
      Sessoes sessoes,
      RegistroDeAcessos acessos,
      Credenciais credenciais,
      Tentativas tentativas,
      Senhas senhas,
      SegundaEtapa segundaEtapa,
      Configuracoes configuracoes) {
    this.usuarios = usuarios;
    this.sessoes = sessoes;
    this.acessos = acessos;
    this.credenciais = credenciais;
    this.tentativas = tentativas;
    this.senhas = senhas;
    this.segundaEtapa = segundaEtapa;
    this.configuracoes = configuracoes;
  }

  public void preferir(UsuarioAtual quem, Preferencias p) {
    travar(quem).preferir(p);
  }

  /** Encerra os outros aparelhos e troca o cookie deste. Devolve o novo valor. */
  public String trocarSenha(UsuarioAtual quem, String atual, String nova) {
    Usuario u = travar(quem);
    conferirSenha(quem, u, atual);
    if (senhas.confere(nova, u.senhaHash())) throw new Falha(400, "senha_repetida");
    var regras = configuracoes.seguranca();
    Falha.exigir(nova.length() >= regras.senhaMinimo());
    boolean usada =
        credenciais.senhasAntigas(u.id(), regras.senhasLembradas()).stream()
            .anyMatch(h -> senhas.confere(nova, h));
    if (usada) throw new Falha(400, "senha_usada");
    // A provisória não conta: ninguém a escolheu.
    if (!u.provisoria()) credenciais.guardarSenhaAntiga(u.id(), u.senhaHash());
    u.definirSenha(senhas.resumir(nova), false);
    u.zerarTentativas();
    sessoes.encerrarTodas(u.id(), quem.sessaoId());
    return sessoes.renovar(quem.sessaoId());
  }

  @Transactional(readOnly = true)
  public Seguranca seguranca(UsuarioAtual quem) {
    boolean ligado = usuarios.findById(quem.id()).orElseThrow().doisFatores();
    return new Seguranca(
        ligado,
        ligado ? credenciais.reservas(quem.id()) : 0,
        sessoes.abertas(quem.id(), quem.sessaoId()));
  }

  public Chave prepararDoisFatores(UsuarioAtual quem, String senha) {
    Usuario u = travar(quem);
    if (u.doisFatores()) throw new Falha(409, "dois_fatores_ligado");
    conferirSenha(quem, u, senha);
    var chave = segundaEtapa.preparar(u);
    return new Chave(chave.segredo(), chave.uri());
  }

  public Reservas ligarDoisFatores(UsuarioAtual quem, String codigo) {
    Usuario u = travar(quem);
    if (u.doisFatores() || u.totpSegredo() == null) throw new Falha(409, "dois_fatores_ligado");
    if (!segundaEtapa.conferirCodigo(u, codigo))
      throw errar(quem, u, Evento.CODIGO_ERRADO, "codigo_incorreto");
    u.zerarTentativas();
    acessos.anotar(Evento.DOIS_FATORES_LIGADO, u.id(), quem.aparelho());
    return new Reservas(segundaEtapa.ligar(u));
  }

  public void desligarDoisFatores(UsuarioAtual quem, String senha) {
    Usuario u = travar(quem);
    if (!u.doisFatores()) throw new Falha(409, "dois_fatores_desligado");
    conferirSenha(quem, u, senha);
    u.zerarTentativas();
    segundaEtapa.desligar(u);
    acessos.anotar(Evento.DOIS_FATORES_DESLIGADO, u.id(), quem.aparelho());
  }

  public void encerrarSessao(UsuarioAtual quem, long sessaoId) {
    if (sessaoId == quem.sessaoId()) throw new Falha(409, "sessao_atual");
    if (!sessoes.encerrarUma(sessaoId, quem.id())) throw Falha.naoEncontrado();
  }

  public void encerrarOutras(UsuarioAtual quem) {
    sessoes.encerrarTodas(quem.id(), quem.sessaoId());
  }

  private Usuario travar(UsuarioAtual quem) {
    return usuarios.travar(quem.id()).orElseThrow();
  }

  private void conferirSenha(UsuarioAtual quem, Usuario u, String senha) {
    if (!senhas.confere(senha, u.senhaHash()))
      throw errar(quem, u, Evento.SENHA_ERRADA, "senha_atual_incorreta");
  }

  private Falha errar(UsuarioAtual quem, Usuario u, Evento evento, String codigo) {
    return tentativas.errar(u, evento, quem.aparelho())
        ? new Falha(401, "conta_bloqueada")
        : new Falha(400, codigo);
  }
}
