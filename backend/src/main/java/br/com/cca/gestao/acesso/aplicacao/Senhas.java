package br.com.cca.gestao.acesso.aplicacao;

import br.com.cca.gestao.compartilhado.seguranca.Cifra;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.stereotype.Component;

/** Argon2id, com 19 MB e 2 passagens por conferência (recomendação da OWASP). */
@Component
class Senhas {
  private final Argon2PasswordEncoder argon = new Argon2PasswordEncoder(16, 32, 1, 19_456, 2);
  private final String ninguem = argon.encode(Cifra.sortearToken());

  String resumir(String senha) {
    return argon.encode(senha);
  }

  boolean confere(String senha, String hash) {
    return argon.matches(senha, hash);
  }

  /** Demora o mesmo que uma conferência: o tempo da resposta não revela se a conta existe. */
  void gastarTempo(String senha) {
    argon.matches(senha, ninguem);
  }

  static String provisoria() {
    return String.join("-", Cifra.sortearLetras(4), Cifra.sortearLetras(4), Cifra.sortearLetras(4));
  }
}
