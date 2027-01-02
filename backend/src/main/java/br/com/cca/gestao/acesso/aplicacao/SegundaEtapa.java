package br.com.cca.gestao.acesso.aplicacao;

import br.com.cca.gestao.acesso.dominio.Totp;
import br.com.cca.gestao.acesso.dominio.Usuario;
import br.com.cca.gestao.acesso.infra.Credenciais;
import br.com.cca.gestao.compartilhado.seguranca.Cifra;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.stream.Stream;
import org.springframework.stereotype.Component;

/** Verificação em duas etapas. O segredo fica cifrado, preso à conta da pessoa. */
@Component
class SegundaEtapa {
  private static final String EMISSOR = "CCA Gestão";
  private static final int RESERVAS = 8;

  /**
   * @param uri endereço que o aplicativo de códigos lê no QR code
   */
  record Chave(String segredo, String uri) {}

  private final Cifra cifra;
  private final Credenciais credenciais;

  SegundaEtapa(Cifra cifra, Credenciais credenciais) {
    this.cifra = cifra;
    this.credenciais = credenciais;
  }

  Chave preparar(Usuario u) {
    byte[] segredo = Cifra.sortear(20);
    u.prepararDoisFatores(cifra.cifrar(segredo, dono(u)));
    String texto = Totp.base32(segredo);
    return new Chave(
        texto,
        "otpauth://totp/%s?secret=%s&issuer=%s"
            .formatted(codificar(EMISSOR + ":" + u.identificacao()), texto, codificar(EMISSOR)));
  }

  boolean conferirCodigo(Usuario u, String codigo) {
    var passo =
        Totp.conferir(
            cifra.decifrar(u.totpSegredo(), dono(u)), codigo.replaceAll("\\s", ""), u.totpUltimo());
    passo.ifPresent(u::usarPasso);
    return passo.isPresent();
  }

  /** Aceita o código do aplicativo ou um de reserva, que se gasta. */
  boolean conferirCodigoOuReserva(Usuario u, String codigo) {
    String limpo = codigo.replaceAll("[\\s-]", "").toLowerCase(Locale.ROOT);
    return conferirCodigo(u, limpo)
        || credenciais.gastarReserva(u.id(), cifra.resumoComChave(limpo));
  }

  /** Os códigos aparecem uma única vez; o banco guarda só o resumo. */
  List<String> ligar(Usuario u) {
    List<String> reservas = Stream.generate(() -> Cifra.sortearLetras(8)).limit(RESERVAS).toList();
    credenciais.trocarReservas(u.id(), reservas.stream().map(cifra::resumoComChave).toList());
    u.ligarDoisFatores();
    return reservas;
  }

  void desligar(Usuario u) {
    u.desligarDoisFatores();
    credenciais.trocarReservas(u.id(), List.of());
  }

  private static String dono(Usuario u) {
    return "totp:" + u.id();
  }

  private static String codificar(String s) {
    return URLEncoder.encode(s, StandardCharsets.UTF_8).replace("+", "%20");
  }
}
