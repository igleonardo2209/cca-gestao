package br.com.cca.gestao.equipe;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class FichasTest extends ComServidor {
  private static final String CPF = "529.982.247-25";

  static Map<String, Object> pessoa(String nome) {
    Map<String, Object> p = new HashMap<>();
    p.put("nome", nome);
    p.put("cpf", "");
    p.put("nascimento", "");
    p.put("telefone", "(61) 99999-0000");
    p.put("email", "");
    p.put(
        "endereco",
        Map.of(
            "cep", "70000-000", "logradouro", "Rua Sigilosa", "numero", "1", "complemento", "",
            "bairro", "", "cidade", "", "uf", "DF"));
    p.put("admissao", "2024-02-01");
    p.put("desligamento", "");
    p.put("ativo", true);
    p.put("cargo", "");
    p.put("setor", "");
    p.put("formacao", "");
    p.put("idiomas", List.of("Inglês"));
    p.put("disponibilidade", List.of(horario(1, "08:00", "12:00"), horario(1, "12:00", "14:00")));
    return p;
  }

  private static Map<String, Object> horario(int dia, String inicio, String fim) {
    return Map.of("dia", dia, "inicio", inicio, "fim", fim);
  }

  private static Map<String, Object> funcionario(String nome, String cargo) {
    Map<String, Object> p = pessoa(nome);
    p.putAll(Map.of("cargo", cargo, "idiomas", List.of(), "disponibilidade", List.of()));
    return p;
  }

  private static Map<String, Object> com(Map<String, Object> p, String campo, Object valor) {
    Map<String, Object> n = new HashMap<>(p);
    n.put(campo, valor);
    return n;
  }

  @Test
  void cadastraLimpaEGuardaOHistorico() {
    Cliente c = como(Cargo.SECRETARIA);
    var r = c.pedir("POST", "/api/professores", com(pessoa("  Ana   Teste "), "cpf", CPF));
    assertThat(r.status()).isEqualTo(200);
    var p = r.corpo();
    assertThat(p.path("nome").asString()).isEqualTo("Ana Teste");
    assertThat(p.path("cpf").asString()).isEqualTo("52998224725");
    assertThat(p.path("telefone").asString()).isEqualTo("61999990000");
    assertThat(p.path("tipo").asString()).isEqualTo("professores");
    assertThat(p.path("codigo").asString()).isEqualTo("PROF003");
    assertThat(p.path("nascimento").asString()).isEmpty();
    assertThat(p.path("disponibilidade")).hasSize(2);
    String rota = "/api/professores/" + p.path("id").asLong();

    var m = c.pedir("PUT", rota, com(pessoa("Ana Teste"), "setor", "Infantil")).corpo();
    assertThat(m.path("movimentos").toString()).contains("CADASTRO", "SETOR", "Infantil");
    assertThat(c.get(rota).corpo()).isEqualTo(m);
    assertThat(c.get("/api/professores").corpo()).hasSize(3);
    assertThat(c.get("/api/funcionarios/" + p.path("id").asLong()).status()).isEqualTo(404);

    // Na auditoria, sem CPF inteiro nem endereço.
    String campos = String.join("", dono.sql("SELECT campos::text FROM auditoria").query(String.class).list());
    assertThat(campos).contains("•••.•••.•••-25").doesNotContain("52998224725", "Sigilosa");
  }

  @Test
  void recusaDadoErrado() {
    Cliente c = como(Cargo.SECRETARIA);
    var ok = pessoa("Errado");
    for (var e :
        List.of(
            com(ok, "nome", " "),
            com(ok, "cpf", "111.111.111-11"),
            com(ok, "telefone", "123"),
            com(ok, "email", "sem-arroba"),
            com(ok, "nascimento", "2999-01-01"),
            com(ok, "nascimento", "2024-02-30"),
            com(ok, "admissao", ""),
            com(ok, "desligamento", "2020-01-01"),
            com(ok, "idiomas", List.of()),
            com(ok, "idiomas", List.of("Francês")),
            com(ok, "disponibilidade", List.of(horario(7, "08:00", "09:00"))),
            com(ok, "disponibilidade", List.of(horario(1, "09:00", "09:00"))),
            com(ok, "disponibilidade", List.of(horario(1, "9h", "10h")))))
      assertThat(c.pedir("POST", "/api/professores", e).status()).as(e.toString()).isEqualTo(400);
    var sobre = List.of(horario(1, "08:00", "10:00"), horario(1, "09:59", "11:00"));
    assertThat(c.pedir("POST", "/api/professores", com(ok, "disponibilidade", sobre)).codigo())
        .isEqualTo("disponibilidade_sobreposta");
    assertThat(c.pedir("POST", "/api/funcionarios", funcionario("X", "PORTEIRO")).status())
        .isEqualTo(400);
  }

  @Test
  void cpfNaoSeRepeteNoMesmoTipo() {
    Cliente c = como(Cargo.SECRETARIA);
    assertThat(c.pedir("POST", "/api/professores", com(pessoa("Um"), "cpf", CPF)).status())
        .isEqualTo(200);
    var r = c.pedir("POST", "/api/professores", com(pessoa("Dois"), "cpf", CPF));
    assertThat(r.codigo()).isEqualTo("cpf_repetido");
    assertThat(r.corpo().toString()).contains("PROF003");
    assertThat(
            c.pedir("POST", "/api/funcionarios", com(funcionario("Um", "DIRECAO"), "cpf", CPF))
                .status())
        .isEqualTo(200);
  }

  @Test
  void quemSaiDaEquipePerdeOAcessoNaHora() {
    Cliente d = como(Cargo.DIRECAO);
    Cliente s = como(Cargo.SECRETARIA);
    String secretaria = "/api/funcionarios/" + ids.get(Cargo.SECRETARIA);
    var fora = com(funcionario("secretaria", "SECRETARIA"), "ativo", false);
    assertThat(s.pedir("PUT", secretaria, fora).codigo()).isEqualTo("proprio_acesso");
    assertThat(d.pedir("PUT", secretaria, fora).status()).isEqualTo(200);
    assertThat(s.get("/api/sessao").status()).isEqualTo(401);

    long outra = pessoa(Cargo.SECRETARIA, "outra");
    Cliente o = como("outra");
    var direcao = com(funcionario("direcao", "DIRECAO"), "ativo", false);
    assertThat(o.pedir("PUT", "/api/funcionarios/" + ids.get(Cargo.DIRECAO), direcao).codigo())
        .isEqualTo("ultima_direcao");
    assertThat(outra).isPositive();
  }

  @Test
  void ausenciasDoProfessor() {
    Cliente c = como(Cargo.COORDENACAO);
    String rota = "/api/professores/" + ids.get(Cargo.PROFESSOR) + "/ausencias";
    Map<String, Object> a =
        new HashMap<>(
            Map.of(
                "tipo", "ATRASO", "inicio", "2026-03-02", "fim", "2026-03-02", "minutos", 15,
                "motivo", "Consulta médica", "justificada", true));
    var r = c.pedir("POST", rota, a);
    assertThat(r.corpo().path("ausencias").get(0).path("minutos").asInt()).isEqualTo(15);
    assertThat(c.pedir("POST", rota, com(a, "fim", "2026-03-03")).status()).isEqualTo(400);
    assertThat(c.pedir("POST", rota, com(a, "minutos", null)).status()).isEqualTo(400);
    var f = com(com(a, "tipo", "FERIAS"), "fim", "2026-03-20");
    r = c.pedir("POST", rota, f);
    assertThat(r.corpo().path("ausencias").get(1).path("minutos").isNull()).isTrue();
    long id = r.corpo().path("ausencias").get(0).path("id").asLong();
    // De outro professor, a ausência não existe.
    String outro = "/api/professores/" + ids.get(Cargo.COORDENACAO_PROFESSOR) + "/ausencias/" + id;
    assertThat(c.pedir("DELETE", outro, null).status()).isEqualTo(404);
    r = c.pedir("DELETE", rota + "/" + id, null);
    assertThat(r.corpo().path("ausencias")).hasSize(1);
    assertThat(r.corpo().path("movimentos").toString())
        .contains("AUSENCIA_ATRASO", "AUSENCIA_FERIAS", "AUSENCIA_REMOVIDA");
    assertThat(contar("auditoria WHERE campos::text LIKE '%médica%'")).isZero();
    assertThat(
            c.pedir("POST", "/api/professores/" + ids.get(Cargo.SECRETARIA) + "/ausencias", a)
                .status())
        .isEqualTo(404);
  }

  @Test
  void cadaCargoSoAlcancaOQueLheCabe() {
    Cliente p = como(Cargo.PROFESSOR);
    assertThat(p.get("/api/professores").status()).isEqualTo(403);
    assertThat(p.get("/api/funcionarios").status()).isEqualTo(403);
    Cliente c = como(Cargo.COORDENACAO);
    assertThat(c.get("/api/professores").status()).isEqualTo(200);
    assertThat(c.get("/api/funcionarios").status()).isEqualTo(403);
    assertThat(c.pedir("POST", "/api/professores", pessoa("Novo")).status()).isEqualTo(403);
    // A TV não é pessoa da equipe.
    assertThat(
            como(Cargo.SECRETARIA).get("/api/funcionarios/" + ids.get(Cargo.PAINEL)).status())
        .isEqualTo(404);
  }

  @Test
  void abrirFichasDemaisViraAlerta() {
    Cliente c = como(Cargo.SECRETARIA);
    long primeiro = 0;
    for (int i = 0; i < 40; i++) {
      long id = semAcesso("Pessoa " + i, "FUNCIONARIO", "OUTRO");
      if (primeiro == 0) primeiro = id;
    }
    for (int i = 0; i < 39; i++) c.get("/api/funcionarios/" + (primeiro + i));
    c.get("/api/funcionarios/" + primeiro);
    assertThat(contar("auditoria WHERE acao = 'CONSULTOU'")).isEqualTo(39);
    assertThat(contar("alerta_seguranca")).isZero();
    c.get("/api/funcionarios/" + (primeiro + 39));
    assertThat(contar("alerta_seguranca WHERE tipo = 'MUITAS_CONSULTAS'")).isEqualTo(1);
  }
}
