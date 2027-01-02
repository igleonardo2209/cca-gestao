package br.com.cca.gestao.acesso.aplicacao;

import br.com.cca.gestao.acesso.dominio.Evento;
import br.com.cca.gestao.acesso.dominio.Usuario;
import br.com.cca.gestao.acesso.infra.PerfilRepository;
import br.com.cca.gestao.acesso.infra.RegistroDeAcessos;
import br.com.cca.gestao.acesso.infra.Sessoes;
import br.com.cca.gestao.acesso.infra.UsuarioRepository;
import br.com.cca.gestao.arquivos.aplicacao.Fotos;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.Aparelho;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.Permissoes;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.equipe.aplicacao.Pessoa;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Entrar e sair. As recusas gravam o erro, por isso a transação não se desfaz com {@link Falha}.
 */
@Service
@Transactional(noRollbackFor = Falha.class)
public class Entrada {
  /**
   * @param token valor do cookie
   * @param sessao {@code null} quando ainda falta o código da segunda etapa
   */
  public record Resultado(String token, SessaoDaPessoa sessao) {
    public boolean naTv() {
      return sessao != null && sessao.cargo() == Cargo.PAINEL;
    }
  }

  private final UsuarioRepository usuarios;
  private final PerfilRepository perfis;
  private final Equipe equipe;
  private final Sessoes sessoes;
  private final RegistroDeAcessos acessos;
  private final Tentativas tentativas;
  private final Senhas senhas;
  private final SegundaEtapa segundaEtapa;
  private final Configuracoes configuracoes;
  private final Fotos fotos;

  Entrada(
      UsuarioRepository usuarios,
      PerfilRepository perfis,
      Equipe equipe,
      Sessoes sessoes,
      RegistroDeAcessos acessos,
      Tentativas tentativas,
      Senhas senhas,
      SegundaEtapa segundaEtapa,
      Configuracoes configuracoes,
      Fotos fotos) {
    this.fotos = fotos;
    this.usuarios = usuarios;
    this.perfis = perfis;
    this.equipe = equipe;
    this.sessoes = sessoes;
    this.acessos = acessos;
    this.tentativas = tentativas;
    this.senhas = senhas;
    this.segundaEtapa = segundaEtapa;
    this.configuracoes = configuracoes;
  }

  /**
   * Entra com o e-mail ou com o nome de usuário. Conta inexistente, bloqueada ou senha errada têm a
   * mesma resposta, no mesmo tempo.
   */
  public Resultado entrar(String login, String senha, String tokenAnterior, Aparelho de) {
    tentativas.conferirRitmo(de);
    Usuario u = usuarios.travarPorLogin(login.trim().toLowerCase(Locale.ROOT)).orElse(null);
    if (u != null) tentativas.retomar(u);
    if (u == null || u.bloqueado()) {
      senhas.gastarTempo(senha);
      acessos.anotar(
          u == null ? Evento.CONTA_INEXISTENTE : Evento.SENHA_ERRADA,
          u == null ? null : u.id(),
          de);
      throw new Falha(401, "credenciais");
    }
    if (!senhas.confere(senha, u.senhaHash())) {
      tentativas.errar(u, Evento.SENHA_ERRADA, de);
      throw new Falha(401, "credenciais");
    }
    Pessoa p = pessoa(u);
    if (!u.ativo() || !p.ativo()) throw new Falha(401, "conta_desativada");
    if (tokenAnterior != null) sessoes.descartar(tokenAnterior);
    // Os erros não zeram aqui: quem sabe só a senha não ganha tentativas de código sem fim.
    if (u.doisFatores()) return new Resultado(sessoes.abrir(u.id(), true, de), null);
    return abrir(u, p, de);
  }

  public Resultado entrarComCodigo(String token, String codigo, Aparelho de) {
    tentativas.conferirRitmo(de);
    Usuario u =
        (token == null ? java.util.Optional.<Long>empty() : sessoes.esperandoCodigo(token))
            .flatMap(usuarios::travar)
            .filter(x -> x.doisFatores() && x.ativo() && !x.bloqueado())
            .orElseThrow(() -> new Falha(401, "codigo_vencido"));
    if (!segundaEtapa.conferirCodigoOuReserva(u, codigo))
      throw new Falha(
          401,
          tentativas.errar(u, Evento.CODIGO_ERRADO, de) ? "conta_bloqueada" : "codigo_incorreto");
    // O cookie muda depois do código: o da primeira etapa não serve para mais nada.
    sessoes.descartar(token);
    return abrir(u, pessoa(u), de);
  }

  public void sair(UsuarioAtual quem) {
    if (sessoes.fechar(quem.sessaoId())) acessos.anotar(Evento.SAIU, quem.id(), quem.aparelho());
  }

  @Transactional(readOnly = true)
  public SessaoDaPessoa atual(UsuarioAtual quem) {
    Usuario u = usuarios.findById(quem.id()).orElseThrow();
    return montar(u, pessoa(u));
  }

  private Resultado abrir(Usuario u, Pessoa p, Aparelho de) {
    u.entrou();
    String token = sessoes.abrir(u.id(), false, de);
    acessos.anotar(Evento.ENTROU, u.id(), de);
    return new Resultado(token, montar(u, p));
  }

  private SessaoDaPessoa montar(Usuario u, Pessoa p) {
    var perfil = perfis.findById(u.cargo()).orElseThrow();
    var seguranca = configuracoes.seguranca();
    var regras = configuracoes.regras();
    return new SessaoDaPessoa(
        p.id(),
        fotos.versao(Fotos.Dono.EQUIPE, p.id()),
        p.nome(),
        u.email(),
        u.usuario(),
        u.cargo(),
        Permissoes.expandir(u.cargo(), perfil.alcance(), perfil.permissoes()),
        u.preferencias(),
        u.trocaPendente(seguranca.senhaValidade()),
        new SessaoDaPessoa.Parametros(
            regras.mediaPadrao(), regras.vagasPadrao(), seguranca.senhaMinimo()));
  }

  private Pessoa pessoa(Usuario u) {
    return equipe.achar(u.colaboradorId()).orElseThrow();
  }
}
