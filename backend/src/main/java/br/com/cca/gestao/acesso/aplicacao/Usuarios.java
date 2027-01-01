package br.com.cca.gestao.acesso.aplicacao;

import br.com.cca.gestao.acesso.dominio.Evento;
import br.com.cca.gestao.acesso.dominio.Usuario;
import br.com.cca.gestao.acesso.infra.PerfilRepository;
import br.com.cca.gestao.acesso.infra.RegistroDeAcessos;
import br.com.cca.gestao.acesso.infra.Sessoes;
import br.com.cca.gestao.acesso.infra.UsuarioRepository;
import br.com.cca.gestao.arquivos.aplicacao.Fotos;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.equipe.aplicacao.Pessoa;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Quem tem acesso ao sistema, e com qual cargo. */
@Service
@Transactional
public class Usuarios {
  public enum Situacao {
    ATIVO,
    BLOQUEADO,
    DESATIVADO
  }

  /**
   * @param id o mesmo do cadastro da pessoa na equipe
   * @param provisoria ainda não trocou a senha provisória
   */
  public record Resumo(
      long id,
      String nome,
      long foto,
      String email,
      String usuario,
      Cargo cargo,
      Situacao situacao,
      boolean provisoria,
      Instant ultimoAcesso) {}

  public record Completo(
      long id,
      String nome,
      long foto,
      String email,
      String usuario,
      Cargo cargo,
      Situacao situacao,
      boolean provisoria,
      Instant ultimoAcesso,
      String tipo,
      boolean proprio,
      boolean doisFatores,
      List<Movimentos.Movimento> movimentos) {}

  public record SemAcesso(long id, String nome, String codigo, String email, Cargo cargo) {}

  /** A senha provisória aparece uma única vez, para ser entregue à pessoa. */
  public record ComSenha(Completo usuario, String senha) {
    @Override
    public String toString() {
      return "ComSenha[…]";
    }
  }

  static final Set<Cargo> COM_ACESSO_TOTAL = Set.of(Cargo.DIRECAO, Cargo.ADMINISTRADOR);
  private static final Pattern EMAIL = Pattern.compile("[^\\s@]+@[^\\s@]+\\.[^\\s@]+");
  private static final Pattern USUARIO = Pattern.compile("[a-z0-9][a-z0-9._-]{3,29}");

  private final UsuarioRepository usuarios;
  private final PerfilRepository perfis;
  private final Equipe equipe;
  private final Sessoes sessoes;
  private final RegistroDeAcessos acessos;
  private final Movimentos movimentos;
  private final Senhas senhas;
  private final SegundaEtapa segundaEtapa;
  private final Avisos avisos;
  private final Fotos fotos;

  Usuarios(
      UsuarioRepository usuarios,
      PerfilRepository perfis,
      Equipe equipe,
      Sessoes sessoes,
      RegistroDeAcessos acessos,
      Movimentos movimentos,
      Senhas senhas,
      SegundaEtapa segundaEtapa,
      Avisos avisos,
      Fotos fotos) {
    this.fotos = fotos;
    this.avisos = avisos;
    this.usuarios = usuarios;
    this.perfis = perfis;
    this.equipe = equipe;
    this.sessoes = sessoes;
    this.acessos = acessos;
    this.movimentos = movimentos;
    this.senhas = senhas;
    this.segundaEtapa = segundaEtapa;
  }

  @Transactional(readOnly = true)
  public List<Resumo> listar() {
    Map<Long, Pessoa> pessoas =
        equipe.todas().stream().collect(Collectors.toMap(Pessoa::id, Function.identity()));
    Map<Long, Long> versoes = fotos.versoes(Fotos.Dono.EQUIPE, pessoas.keySet());
    return usuarios.findAll().stream()
        .map(u ->
            resumo(u, pessoas.get(u.colaboradorId()), versoes.getOrDefault(u.colaboradorId(), 0L)))
        .toList();
  }

  @Transactional(readOnly = true)
  public Completo ver(long id, UsuarioAtual quem) {
    return completo(usuarios.findByColaboradorId(id).orElseThrow(Falha::naoEncontrado), quem);
  }

  @Transactional(readOnly = true)
  public List<SemAcesso> semAcesso() {
    Set<Long> comAcesso =
        usuarios.findAll().stream().map(Usuario::colaboradorId).collect(Collectors.toSet());
    return equipe.ativas().stream()
        .filter(p -> !comAcesso.contains(p.id()))
        .map(p -> new SemAcesso(p.id(), p.nome(), p.codigo(), p.email(), sugerir(p)))
        .toList();
  }

  /** Como a pessoa entra: e-mail, nome de usuário ou os dois. O que não tem vem vazio. */
  public record Login(String email, String usuario) {
    Login limpo() {
      return new Login(
          email.trim().toLowerCase(Locale.ROOT), usuario.trim().toLowerCase(Locale.ROOT));
    }
  }

  public ComSenha criar(long colaboradorId, Login login, Cargo cargo, UsuarioAtual quem) {
    Falha.exigir(cargo != Cargo.PAINEL);
    if (cargo == Cargo.ADMINISTRADOR) exigirAdministrador(quem);
    Pessoa p = equipe.achar(colaboradorId).filter(Pessoa::ativo).orElseThrow(Falha::invalido);
    Falha.exigir(usuarios.findByColaboradorId(colaboradorId).isEmpty());
    Login limpo = conferirLogin(login, cargo, null);
    conferirCargo(p, cargo);
    return criarConta(p, limpo, cargo, quem);
  }

  /** Conta da TV da recepção: entra com um nome de usuário e não é de nenhuma pessoa (D71). */
  public ComSenha criarPainel(String nome, String usuario, UsuarioAtual quem) {
    Login limpo = conferirLogin(new Login("", usuario), Cargo.PAINEL, null);
    return criarConta(equipe.cadastrarPainel(nome.trim()), limpo, Cargo.PAINEL, quem);
  }

  private ComSenha criarConta(Pessoa p, Login login, Cargo cargo, UsuarioAtual quem) {
    String senha = Senhas.provisoria();
    Usuario u =
        usuarios.saveAndFlush(
            new Usuario(p.id(), cargo, login.email(), login.usuario(), senhas.resumir(senha)));
    anotar(u, quem, "ACESSO_CRIADO", Map.of("cargo", cargo.name()));
    return new ComSenha(completo(u, quem), senha);
  }

  /**
   * @param confirmou quem pede acabou de digitar a própria senha; o cargo só muda assim
   */
  public Completo alterar(long id, Login login, Cargo cargo, boolean confirmou, UsuarioAtual quem) {
    Usuario u = travar(id);
    protegerAdministrador(u, quem);
    // A conta da TV não vira conta de pessoa, nem o contrário.
    Falha.exigir((cargo == Cargo.PAINEL) == (u.cargo() == Cargo.PAINEL));
    Login limpo = conferirLogin(login, cargo, u);
    if (cargo != u.cargo()) {
      impedirProprio(u, quem);
      if (!confirmou) throw new Falha(400, "confirme_senha");
      if (cargo == Cargo.ADMINISTRADOR) exigirAdministrador(quem);
      conferirCargo(pessoa(u), cargo);
      exigirOutraDirecao(u);
      anotar(u, quem, "ACESSO_CARGO", Map.of("cargo", cargo.name()));
      u.mudarCargo(cargo);
      sessoes.encerrarTodas(u.id(), 0);
    }
    if (!limpo.email().equals(u.email())) {
      anotar(u, quem, "ACESSO_EMAIL", mudanca(u.email(), limpo.email()));
      u.mudarEmail(limpo.email());
    }
    if (!limpo.usuario().equals(u.usuario())) {
      anotar(u, quem, "ACESSO_USUARIO", mudanca(u.usuario(), limpo.usuario()));
      u.mudarUsuario(limpo.usuario());
    }
    return completo(u, quem);
  }

  public Completo desbloquear(long id, UsuarioAtual quem) {
    Usuario u = travar(id);
    if (!u.bloqueado()) throw new Falha(409, "conta_nao_bloqueada");
    u.desbloquear();
    avisos.darBaixa(Tentativas.chaveDaConta(id));
    anotar(u, quem, "ACESSO_DESBLOQUEIO", Map.of());
    return completo(u, quem);
  }

  /** Para quem ficou sem o celular. A própria pessoa desliga em Minha conta, com a senha. */
  public Completo desligarDoisFatores(long id, UsuarioAtual quem) {
    Usuario u = travar(id);
    impedirProprio(u, quem);
    protegerAdministrador(u, quem);
    if (!u.doisFatores()) throw new Falha(409, "dois_fatores_desligado");
    segundaEtapa.desligar(u);
    acessos.anotar(Evento.DOIS_FATORES_DESLIGADO, u.id(), quem.aparelho());
    sessoes.encerrarTodas(u.id(), 0);
    anotar(u, quem, "ACESSO_DOIS_FATORES", Map.of());
    return completo(u, quem);
  }

  public ComSenha novaSenha(long id, UsuarioAtual quem) {
    Usuario u = travar(id);
    impedirProprio(u, quem);
    protegerAdministrador(u, quem);
    String senha = Senhas.provisoria();
    u.definirSenha(senhas.resumir(senha), u.cargo() != Cargo.PAINEL);
    u.desbloquear();
    avisos.darBaixa(Tentativas.chaveDaConta(id));
    sessoes.encerrarTodas(u.id(), 0);
    anotar(u, quem, "ACESSO_SENHA", Map.of());
    return new ComSenha(completo(u, quem), senha);
  }

  public Completo ativar(long id, boolean ativo, UsuarioAtual quem) {
    Usuario u = travar(id);
    impedirProprio(u, quem);
    if (!ativo) exigirOutraDirecao(u);
    else if (!pessoa(u).ativo()) throw new Falha(409, "pessoa_desligada");
    if (u.ativo() != ativo)
      anotar(u, quem, ativo ? "ACESSO_REATIVADO" : "ACESSO_DESATIVADO", Map.of());
    u.ativar(ativo);
    if (!ativo) sessoes.encerrarTodas(u.id(), 0);
    return completo(u, quem);
  }

  /** Quem deixa a equipe não entra mais, mas sempre resta alguém da direção. */
  void pessoaVaiSair(long colaboradorId, UsuarioAtual quem) {
    usuarios
        .travarPorColaborador(colaboradorId)
        .ifPresent(u -> {
          impedirProprio(u, quem);
          exigirOutraDirecao(u);
          sessoes.encerrarTodas(u.id(), 0);
        });
  }

  private Usuario travar(long colaboradorId) {
    return usuarios.travarPorColaborador(colaboradorId).orElseThrow(Falha::naoEncontrado);
  }

  private Pessoa pessoa(Usuario u) {
    return equipe.achar(u.colaboradorId()).orElseThrow();
  }

  private static Map<String, String> mudanca(String de, String para) {
    return Map.of("de", de.isEmpty() ? "–" : de, "para", para.isEmpty() ? "–" : para);
  }

  /** A TV entra só com nome de usuário. As pessoas, com um dos dois ou com ambos. */
  private Login conferirLogin(Login enviado, Cargo cargo, Usuario atual) {
    Login l = enviado.limpo();
    Falha.exigir(!l.email().isEmpty() || !l.usuario().isEmpty());
    Falha.exigir(
        l.email().isEmpty() || cargo != Cargo.PAINEL && EMAIL.matcher(l.email()).matches());
    Falha.exigir(l.usuario().isEmpty() || USUARIO.matcher(l.usuario()).matches());
    if (deOutro(usuarios.findByEmail(l.email()), atual)) throw new Falha(409, "email_em_uso");
    if (deOutro(usuarios.findByUsuario(l.usuario()), atual)) throw new Falha(409, "usuario_em_uso");
    return l;
  }

  private static boolean deOutro(Optional<Usuario> achado, Usuario atual) {
    return achado.filter(x -> atual == null || !x.id().equals(atual.id())).isPresent();
  }

  /** Quem dá aula chega às turmas dele pela ficha: o cargo depende do cadastro de professor. */
  private static void conferirCargo(Pessoa p, Cargo cargo) {
    if (cargo.daAula() && !p.professor()) throw new Falha(409, "cargo_exige_professor");
  }

  private static void impedirProprio(Usuario u, UsuarioAtual quem) {
    if (u.id() == quem.id()) throw new Falha(409, "proprio_acesso");
  }

  /** Com a senha ou o login de um administrador na mão, a direção entraria no lugar dele (D148). */
  private static void protegerAdministrador(Usuario u, UsuarioAtual quem) {
    if (u.cargo() == Cargo.ADMINISTRADOR && quem.cargo() != Cargo.ADMINISTRADOR)
      throw new Falha(403, "so_administrador");
  }

  /** Enquanto não há nenhum em uso, a direção escolhe o primeiro. */
  private void exigirAdministrador(UsuarioAtual quem) {
    if (quem.cargo() == Cargo.ADMINISTRADOR) return;
    boolean existe =
        usuarios.findByCargoIn(Set.of(Cargo.ADMINISTRADOR)).stream()
            .anyMatch(x -> x.ativo() && pessoa(x).ativo());
    if (existe) throw new Falha(403, "so_administrador");
  }

  /** Alguém com acesso total precisa sempre poder entrar: direção ou administrador. */
  private void exigirOutraDirecao(Usuario u) {
    if (!u.cargo().total()) return;
    // Uma decisão por vez: duas pessoas com acesso total não se retiram ao mesmo tempo.
    perfis.travar(Cargo.DIRECAO);
    boolean outra =
        usuarios.findByCargoIn(COM_ACESSO_TOTAL).stream()
            .anyMatch(x -> !x.id().equals(u.id()) && x.ativo() && pessoa(x).ativo());
    if (!outra) throw new Falha(409, "ultima_direcao");
  }

  /** Acesso total nunca é sugerido: quem cria o acesso escolhe de propósito. */
  private static Cargo sugerir(Pessoa p) {
    if (p.professor()) return Cargo.PROFESSOR;
    return switch (p.cargo()) {
      case "COORDENACAO" -> Cargo.COORDENACAO;
      case "COORDENACAO_PROFESSOR" -> Cargo.COORDENACAO_PROFESSOR;
      case "SECRETARIA" -> Cargo.SECRETARIA;
      default -> null;
    };
  }

  private void anotar(Usuario u, UsuarioAtual quem, String tipo, Map<String, String> dados) {
    movimentos.anotar(Movimentos.Ficha.USUARIO, u.id(), tipo, dados, quem.nome());
  }

  private static Resumo resumo(Usuario u, Pessoa p, long foto) {
    Situacao s =
        !u.ativo() || !p.ativo()
            ? Situacao.DESATIVADO
            : u.bloqueado() ? Situacao.BLOQUEADO : Situacao.ATIVO;
    return new Resumo(
        p.id(),
        p.nome(),
        foto,
        u.email(),
        u.usuario(),
        u.cargo(),
        s,
        u.provisoria(),
        u.ultimoAcesso());
  }

  private Completo completo(Usuario u, UsuarioAtual quem) {
    Pessoa p = pessoa(u);
    Resumo r = resumo(u, p, fotos.versao(Fotos.Dono.EQUIPE, p.id()));
    return new Completo(
        r.id,
        r.nome,
        r.foto,
        r.email,
        r.usuario,
        r.cargo,
        r.situacao,
        r.provisoria,
        r.ultimoAcesso,
        p.tipo(),
        u.id() == quem.id(),
        u.doisFatores(),
        movimentos.de(Movimentos.Ficha.USUARIO, u.id()));
  }
}
