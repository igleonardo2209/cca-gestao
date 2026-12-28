package br.com.cca.gestao.acesso;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.acesso.dominio.Totp;
import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** Senha, duas etapas e sessões da própria pessoa. */
class ContaTest extends ComServidor {
  private static final String NOVA = "outra-senha-bem-longa";

  private static Cliente.Resposta trocar(Cliente c, String atual, String nova) {
    return c.pedir("PUT", "/api/conta/senha", Map.of("atual", atual, "nova", nova));
  }

  @Test
  void trocarSenhaTrocaOCookieEDerrubaOsOutrosAparelhos() {
    Cliente a = como(Cargo.PROFESSOR);
    Cliente b = como(Cargo.PROFESSOR);
    String antes = a.cookies.get("__Host-cca");
    assertThat(trocar(a, SENHA, NOVA).status()).isEqualTo(204);
    assertThat(a.cookies.get("__Host-cca")).isNotEqualTo(antes);
    assertThat(a.get("/api/sessao").status()).isEqualTo(200);
    assertThat(b.get("/api/sessao").status()).isEqualTo(401);
    a.cookies.put("__Host-cca", antes);
    assertThat(a.get("/api/sessao").status()).isEqualTo(401);
    assertThat(navegador().entrar("professor@teste.local", SENHA).status()).isEqualTo(401);
  }

  @Test
  void regrasDaSenhaNova() {
    Cliente c = como(Cargo.PROFESSOR);
    assertThat(trocar(c, SENHA, SENHA).codigo()).isEqualTo("senha_repetida");
    assertThat(trocar(c, SENHA, "curta").codigo()).isEqualTo("dados_invalidos");
    assertThat(trocar(c, SENHA, NOVA).status()).isEqualTo(204);
    assertThat(trocar(c, NOVA, SENHA).codigo()).isEqualTo("senha_usada");
    assertThat(trocar(c, "não é essa", "mais-uma-senha-longa").codigo())
        .isEqualTo("senha_atual_incorreta");
  }

  @Test
  void adivinharASenhaComASessaoAbertaTambemBloqueia() {
    Cliente c = como(Cargo.PROFESSOR);
    for (int i = 0; i < 4; i++)
      assertThat(trocar(c, "errada", NOVA).codigo()).isEqualTo("senha_atual_incorreta");
    assertThat(trocar(c, "errada", NOVA).codigo()).isEqualTo("conta_bloqueada");
    assertThat(c.get("/api/sessao").status()).isEqualTo(401);
  }

  @Test
  void comSenhaPendenteSoTrocaASenha() {
    Cliente c = como(Cargo.DIRECAO);
    dono.sql("UPDATE usuario SET senha_desde = now() - interval '91 days'").update();
    assertThat(c.get("/api/sessao").corpo().path("trocarSenha").asString()).isEqualTo("VENCIDA");
    assertThat(c.get("/api/usuarios").codigo()).isEqualTo("trocar_senha");
    assertThat(c.get("/api/conta/seguranca").codigo()).isEqualTo("trocar_senha");
    assertThat(trocar(c, SENHA, NOVA).status()).isEqualTo(204);
    assertThat(c.get("/api/usuarios").status()).isEqualTo(200);
  }

  @Test
  void sessaoTerminaParadaOuDepoisDeDozeHoras() {
    configurar("{\"sessaoMinutos\": 30}");
    Cliente parada = como(Cargo.PROFESSOR);
    dono.sql("UPDATE sessao SET ultimo_uso = now() - interval '31 minutes'").update();
    assertThat(parada.get("/api/sessao").status()).isEqualTo(401);
    Cliente longa = como(Cargo.PROFESSOR);
    dono.sql("UPDATE sessao SET inicio = now() - interval '12 hours 1 minute'").update();
    assertThat(longa.get("/api/sessao").status()).isEqualTo(401);
    assertThat(contar("acesso_log WHERE evento = 'EXPIROU'")).isEqualTo(2);
    assertThat(contar("sessao")).isZero();
  }

  @Test
  void usarRenovaMasOSinoNao() {
    Cliente c = como(Cargo.PROFESSOR);
    dono.sql("UPDATE sessao SET ultimo_uso = now() - interval '20 minutes'").update();
    c.get("/api/notificacoes");
    assertThat(contar("sessao WHERE ultimo_uso < now() - interval '10 minutes'")).isEqualTo(1);
    c.get("/api/sessao");
    assertThat(contar("sessao WHERE ultimo_uso < now() - interval '10 minutes'")).isZero();
  }

  @Test
  void ninguemEncerraASessaoDeOutraPessoa() {
    como(Cargo.SECRETARIA);
    long alheia = dono.sql("SELECT max(id) FROM sessao").query(Long.class).single();
    Cliente c = como(Cargo.PROFESSOR);
    assertThat(c.pedir("DELETE", "/api/conta/sessoes/" + alheia, null).status()).isEqualTo(404);
    como(Cargo.PROFESSOR);
    var sessoes = c.get("/api/conta/seguranca").corpo().path("sessoes");
    assertThat(sessoes).hasSize(2);
    assertThat(sessoes.get(0).path("atual").asBoolean()).isTrue();
    long atual = sessoes.get(0).path("id").asLong();
    assertThat(c.pedir("DELETE", "/api/conta/sessoes/" + atual, null).codigo())
        .isEqualTo("sessao_atual");
    assertThat(c.pedir("DELETE", "/api/conta/sessoes", null).corpo().path("sessoes")).hasSize(1);
  }

  @Test
  void duasEtapasDoComecoAoFim() {
    Cliente c = como(Cargo.PROFESSOR);
    assertThat(c.pedir("POST", "/api/conta/dois-fatores", Map.of("senha", "x")).codigo())
        .isEqualTo("senha_atual_incorreta");
    var chave = c.pedir("POST", "/api/conta/dois-fatores", Map.of("senha", SENHA)).corpo();
    byte[] segredo = deBase32(chave.path("segredo").asString());
    assertThat(chave.path("uri").asString())
        .startsWith("otpauth://totp/CCA%20Gest%C3%A3o%3Aprofessor%40teste.local?secret=");
    byte[] guardado =
        dono.sql("SELECT totp_segredo FROM usuario WHERE cargo = 'PROFESSOR'")
            .query(byte[].class)
            .single();
    assertThat(HexFormat.of().formatHex(guardado))
        .hasSize(98)
        .doesNotContain(HexFormat.of().formatHex(segredo));

    long passo = Totp.passoAtual();
    // Um passo antes, para sobrar o atual e o seguinte nas entradas abaixo.
    var ligado =
        c.pedir(
            "PUT", "/api/conta/dois-fatores", Map.of("codigo", Totp.codigo(segredo, passo - 1)));
    List<String> reservas = new ArrayList<>();
    ligado.corpo().path("reservas").forEach(r -> reservas.add(r.asString()));
    assertThat(reservas).hasSize(8).allMatch(r -> r.length() == 8);
    assertThat(contar("codigo_reserva WHERE codigo_hash = ?", reservas.getFirst())).isZero();

    Cliente d = navegador();
    assertThat(d.entrar("professor@teste.local", SENHA).corpo().path("etapa").asString())
        .isEqualTo("CODIGO");
    assertThat(d.get("/api/sessao").status()).as("a senha sozinha não entra").isEqualTo(401);
    assertThat(codigo(d, "000000").codigo()).isEqualTo("codigo_incorreto");
    String certo = Totp.codigo(segredo, passo);
    assertThat(codigo(d, certo).status()).isEqualTo(200);
    assertThat(d.get("/api/sessao").status()).isEqualTo(200);

    Cliente e = navegador();
    e.entrar("professor@teste.local", SENHA);
    assertThat(codigo(e, certo).codigo())
        .as("o mesmo código não vale de novo")
        .isEqualTo("codigo_incorreto");
    assertThat(
            codigo(e, reservas.getFirst().substring(0, 4) + "-" + reservas.getFirst().substring(4))
                .status())
        .isEqualTo(200);
    Cliente f = navegador();
    f.entrar("professor@teste.local", SENHA);
    assertThat(codigo(f, reservas.getFirst()).status()).as("a reserva se gasta").isEqualTo(401);
    assertThat(c.get("/api/conta/seguranca").corpo().path("reservas").asInt()).isEqualTo(7);

    var fim = c.pedir("POST", "/api/conta/dois-fatores/desligar", Map.of("senha", SENHA));
    assertThat(fim.corpo().path("doisFatores").asBoolean()).isFalse();
    assertThat(contar("codigo_reserva")).isZero();
  }

  @Test
  void acertarASenhaNaoDaTentativasDeCodigoSemFim() {
    Cliente c = como(Cargo.PROFESSOR);
    var chave = c.pedir("POST", "/api/conta/dois-fatores", Map.of("senha", SENHA)).corpo();
    byte[] segredo = deBase32(chave.path("segredo").asString());
    c.pedir(
        "PUT",
        "/api/conta/dois-fatores",
        Map.of("codigo", Totp.codigo(segredo, Totp.passoAtual())));
    String ultimo = "";
    for (int i = 0; i < 5; i++) {
      Cliente d = navegador();
      d.entrar("professor@teste.local", SENHA);
      ultimo = codigo(d, "abcdef").codigo();
    }
    assertThat(ultimo).isEqualTo("conta_bloqueada");
  }

  @Test
  void aEsperaPeloCodigoVence() {
    assertThat(codigo(navegador(), "123456").codigo()).isEqualTo("codigo_vencido");
    dono.sql("UPDATE usuario SET dois_fatores = true, totp_segredo = 'x' WHERE cargo = 'PROFESSOR'")
        .update();
    Cliente c = navegador();
    c.entrar("professor@teste.local", SENHA);
    dono.sql("UPDATE sessao SET inicio = now() - interval '6 minutes'").update();
    assertThat(codigo(c, "123456").codigo()).isEqualTo("codigo_vencido");
  }

  private static Cliente.Resposta codigo(Cliente c, String codigo) {
    return c.pedir("POST", "/api/sessao/codigo", Map.of("codigo", codigo));
  }

  private static byte[] deBase32(String s) {
    var saida = new ByteArrayOutputStream();
    int resto = 0;
    int bits = 0;
    for (char ch : s.toCharArray()) {
      resto = (resto << 5) | "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(ch);
      bits += 5;
      if (bits >= 8) {
        bits -= 8;
        saida.write(resto >> bits);
        resto &= (1 << bits) - 1;
      }
    }
    return saida.toByteArray();
  }
}
