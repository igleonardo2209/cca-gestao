package br.com.cca.gestao.acesso.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import br.com.cca.gestao.compartilhado.auditoria.Mascarado;
import br.com.cca.gestao.compartilhado.auditoria.Sigiloso;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Version;
import java.time.Duration;
import java.time.Instant;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Conta de acesso de uma pessoa da equipe. */
@Entity
public class Usuario implements Auditavel {
  private static final int MAX_TENTATIVAS = 5;

  /** Para sempre, qualquer um que soubesse o login trancaria a pessoa do lado de fora (D148). */
  public static final Duration BLOQUEIO = Duration.ofMinutes(15);

  public enum Troca {
    PROVISORIA,
    VENCIDA
  }

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ForaDaAuditoria("nunca muda")
  private long colaboradorId;

  @Enumerated(EnumType.STRING)
  private Cargo cargo;

  @Mascarado(Mascarado.Tipo.EMAIL)
  private String email;

  private String usuario;

  @Sigiloso("senha")
  private String senhaHash;

  @ForaDaAuditoria("acompanha a senha")
  private Instant senhaDesde;

  private boolean provisoria;

  @ForaDaAuditoria("os erros já ficam no registro de acessos")
  private short tentativas;

  private boolean bloqueado;

  @ForaDaAuditoria("acompanha o bloqueio")
  private Instant bloqueadoAte;

  @ForaDaAuditoria("segredo; ligar e desligar aparece em doisFatores")
  private byte[] totpSegredo;

  private boolean doisFatores;

  @ForaDaAuditoria("muda a cada entrada")
  private long totpUltimo;

  private boolean ativo = true;

  @ForaDaAuditoria("muda a cada entrada")
  private Instant ultimoAcesso;

  @JdbcTypeCode(SqlTypes.JSON)
  @ForaDaAuditoria("gosto pessoal")
  private Preferencias preferencias = Preferencias.PADRAO;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Usuario() {}

  public Usuario(long colaboradorId, Cargo cargo, String email, String usuario, String senhaHash) {
    this.colaboradorId = colaboradorId;
    this.cargo = cargo;
    mudarEmail(email);
    mudarUsuario(usuario);
    // A da TV já é definitiva: ninguém a trocaria na recepção (D71).
    definirSenha(senhaHash, cargo != Cargo.PAINEL);
  }

  /** Na quinta vez seguida, bloqueia. Devolve se bloqueou agora. */
  public boolean errou() {
    if (bloqueioVencido()) desbloquear();
    if (bloqueado) return false;
    tentativas++;
    bloqueado = tentativas >= MAX_TENTATIVAS;
    if (bloqueado) bloqueadoAte = Instant.now().plus(BLOQUEIO);
    return bloqueado;
  }

  public void entrou() {
    tentativas = 0;
    ultimoAcesso = Instant.now();
  }

  public void zerarTentativas() {
    tentativas = 0;
  }

  public void desbloquear() {
    bloqueado = false;
    bloqueadoAte = null;
    tentativas = 0;
  }

  public final void definirSenha(String hash, boolean provisoria) {
    this.senhaHash = hash;
    this.provisoria = provisoria;
    this.senhaDesde = Instant.now();
  }

  public Troca trocaPendente(int validadeEmDias) {
    return trocaPendente(cargo, provisoria, senhaDesde, validadeEmDias);
  }

  public static Troca trocaPendente(
      Cargo cargo, boolean provisoria, Instant desde, int validadeEmDias) {
    if (cargo == Cargo.PAINEL) return null;
    if (provisoria) return Troca.PROVISORIA;
    boolean vencida =
        validadeEmDias > 0 && !Instant.now().isBefore(desde.plus(Duration.ofDays(validadeEmDias)));
    return vencida ? Troca.VENCIDA : null;
  }

  public void prepararDoisFatores(byte[] segredoCifrado) {
    totpSegredo = segredoCifrado;
    doisFatores = false;
    totpUltimo = 0;
  }

  public void ligarDoisFatores() {
    doisFatores = true;
  }

  public void desligarDoisFatores() {
    doisFatores = false;
    totpSegredo = null;
    totpUltimo = 0;
  }

  /** O mesmo código não vale duas vezes. */
  public void usarPasso(long passo) {
    totpUltimo = passo;
  }

  public void mudarCargo(Cargo novo) {
    cargo = novo;
  }

  public final void mudarEmail(String novo) {
    email = novo.isEmpty() ? null : novo;
  }

  public final void mudarUsuario(String novo) {
    usuario = novo.isEmpty() ? null : novo;
  }

  public void ativar(boolean sim) {
    ativo = sim;
  }

  public void preferir(Preferencias novas) {
    preferencias = novas;
  }

  public Long id() {
    return id;
  }

  public long colaboradorId() {
    return colaboradorId;
  }

  public Cargo cargo() {
    return cargo;
  }

  /** Vazio quando a pessoa entra só com o nome de usuário. */
  public String email() {
    return email == null ? "" : email;
  }

  /** Vazio quando a pessoa entra só com o e-mail. */
  public String usuario() {
    return usuario == null ? "" : usuario;
  }

  /** O que identifica a conta: o e-mail ou, sem ele, o nome de usuário. */
  public String identificacao() {
    return email == null ? usuario : email;
  }

  public String senhaHash() {
    return senhaHash;
  }

  public boolean provisoria() {
    return provisoria;
  }

  public boolean bloqueado() {
    return bloqueado && (bloqueadoAte == null || Instant.now().isBefore(bloqueadoAte));
  }

  /** O tempo do bloqueio passou, e ninguém voltou desde então. */
  public boolean bloqueioVencido() {
    return bloqueado && !bloqueado();
  }

  public byte[] totpSegredo() {
    return totpSegredo;
  }

  public boolean doisFatores() {
    return doisFatores;
  }

  public long totpUltimo() {
    return totpUltimo;
  }

  public boolean ativo() {
    return ativo;
  }

  public Instant ultimoAcesso() {
    return ultimoAcesso;
  }

  public Preferencias preferencias() {
    return preferencias;
  }

  @Override
  public Registro registro() {
    return new Registro(
        "usuarios",
        "usuario",
        id.toString(),
        "equipe",
        colaboradorId,
        "",
        "/usuarios/" + colaboradorId);
  }
}
