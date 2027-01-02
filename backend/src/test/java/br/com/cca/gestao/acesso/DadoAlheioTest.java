package br.com.cca.gestao.acesso;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/**
 * Percorre as rotas do contrato trocando o número do endereço pelo de uma turma e de um aluno de
 * outro professor. Rota nova entra sozinha.
 */
class DadoAlheioTest extends ComTurma {
  private static final String NOME = "Segredo Alheio";
  private static final Pattern EXIGE =
      Pattern.compile("Permissão ([a-z_]+:[a-z_]+)(, em todas as turmas)?(; .*)?");
  private static final Map<Cargo, Integer> MINIMO =
      Map.of(
          Cargo.DIRECAO,
          4,
          Cargo.ADMINISTRADOR,
          0,
          Cargo.COORDENACAO,
          100,
          Cargo.COORDENACAO_PROFESSOR,
          100,
          Cargo.SECRETARIA,
          60,
          Cargo.PROFESSOR,
          110,
          Cargo.PAINEL,
          200);
  private static final Pattern PARAMETRO = Pattern.compile("\\{(\\w+)}");

  /**
   * @param exige o que o contrato diz que a rota pede
   */
  private record Rota(String metodo, String modelo, String exige, JsonNode corpo) {
    boolean de(String... inicios) {
      for (String i : inicios) if (modelo.startsWith(i)) return true;
      return false;
    }
  }

  private long titular;
  private long turma;
  private long aluno;

  @BeforeEach
  void preparar() {
    titular = pessoa(Cargo.PROFESSOR, "titular");
    turma = turma("Alheia", titular, "14:00", "15:30");
    aluno = aluno(NOME, turma);
    // Aniversariante do mês aparece na TV para todos, de propósito (D115): este não pode ser um.
    dono.sql("UPDATE aluno SET nascimento = ? WHERE id = ?")
        .params(HOJE.plusMonths(6).minusYears(30), aluno)
        .update();
  }

  private static JsonNode contrato() throws IOException {
    return Cliente.JSON.readTree(Files.readString(Path.of("../docs/api/openapi.json")));
  }

  private static List<Rota> rotas() throws IOException {
    var l = new ArrayList<Rota>();
    contrato()
        .path("paths")
        .properties()
        .forEach(p ->
            p.getValue()
                .properties()
                .forEach(m ->
                    l.add(
                        new Rota(
                            m.getKey().toUpperCase(),
                            p.getKey(),
                            m.getValue().path("description").asString(),
                            m.getValue()
                                .path("requestBody")
                                .path("content")
                                .path("application/json")
                                .path("schema")))));
    assertThat(l).hasSizeGreaterThan(200);
    return l;
  }

  private String endereco(Rota r) {
    return PARAMETRO
        .matcher(r.modelo())
        .replaceAll(m ->
            switch (m.group(1)) {
              case "aluno", "alunoId" -> "" + aluno;
              case "data", "dia" -> HOJE.toString();
              case "chave" -> "" + turma;
              case "id" ->
                  r.de("/api/alunos", "/api/fotos/alunos", "/api/clube/alunos")
                      ? "" + aluno
                      : r.de("/api/turmas", "/api/thematic/turmas") ? "" + turma : "1";
              default -> "1";
            });
  }

  /** As leituras que devolvem o nome do aluno, para esta pessoa. */
  private List<String> mostram(Cliente c) throws IOException {
    var l = new ArrayList<String>();
    for (Rota r : rotas()) {
      // O canal fica aberto e só diz "mudou": NotificacoesTest confere que não leva conteúdo.
      if (!r.metodo().equals("GET") || r.modelo().endsWith("/ao-vivo")) continue;
      var resposta = c.get(endereco(r));
      assertThat(resposta.status()).as(r.modelo()).isLessThan(500);
      if (resposta.http().body().contains(NOME)) l.add(r.modelo());
    }
    return l;
  }

  @Test
  void leituraNenhumaMostraAlunoDeOutroProfessor() throws IOException {
    // Com quem pode ver, a mesma volta acha o nome: sem isso, o teste passaria sem conferir nada.
    assertThat(mostram(como(Cargo.DIRECAO)))
        .contains("/api/alunos/{id}", "/api/turmas/{id}", "/api/turmas/{chave}/notas/{n}");
    assertThat(mostram(como("titular"))).contains("/api/alunos/{id}", "/api/turmas/{id}");
    assertThat(mostram(como(Cargo.PROFESSOR))).isEmpty();
  }

  @Test
  void nadaDeOutraTurmaAbreNemMuda() throws IOException {
    Cliente professor = como(Cargo.PROFESSOR);
    for (Rota r : rotas()) {
      if (!r.modelo().contains("{") || !r.de("/api/turmas/", "/api/alunos/", "/api/fotos/alunos/"))
        continue;
      var corpo = r.metodo().equals("GET") || r.metodo().equals("DELETE") ? null : "{}";
      int status = professor.pedir(r.metodo(), endereco(r), corpo).status();
      assertThat(status).as(r.metodo() + " " + r.modelo()).isBetween(400, 499);
    }
    assertThat(contar("vinculo WHERE fim IS NULL")).isEqualTo(1);
  }

  @Test
  void cadaCargoSoAlcancaAsRotasDaPermissaoDele() throws IOException {
    for (Cargo cargo : Cargo.values()) {
      Cliente c = como(cargo);
      JsonNode tem = c.get("/api/sessao").corpo().path("permissoes");
      int recusadas = 0;
      for (Rota r : rotas()) {
        Matcher m = EXIGE.matcher(r.exige());
        boolean daTv = r.exige().contains("conta da TV");
        if (!m.matches() || (daTv && cargo == Cargo.PAINEL)) continue;
        String alcance = tem.path(m.group(1)).asString("");
        if (m.group(2) == null ? !alcance.isEmpty() : alcance.equals("TODOS")) continue;
        var resposta = c.pedir(r.metodo(), endereco(r), r.metodo().equals("GET") ? null : "{}");
        assertThat(resposta.status() + " " + resposta.codigo())
            .as(cargo + " " + r.metodo() + " " + r.modelo())
            .isEqualTo("403 sem_permissao");
        recusadas++;
      }
      // Sem isto, um contrato lido errado deixaria o teste passar sem conferir nada.
      assertThat(recusadas).as(cargo.name()).isGreaterThanOrEqualTo(MINIMO.get(cargo));
    }
  }

  @Test
  void semEntrarNadaAbre() throws IOException {
    Cliente c = navegador();
    for (Rota r : rotas()) {
      if (r.exige().equals("Sem sessão")) continue;
      var resposta = c.pedir(r.metodo(), endereco(r), r.metodo().equals("GET") ? null : "{}");
      assertThat(resposta.status()).as(r.metodo() + " " + r.modelo()).isEqualTo(401);
    }
  }

  /** Um pedido que passa na conferência dos campos: quem recusa é a regra de quem pode. */
  private Object preencher(JsonNode esquemas, JsonNode e, String campo) {
    if (e.has("$ref")) {
      String nome = e.path("$ref").asString();
      return preencher(esquemas, esquemas.path(nome.substring(nome.lastIndexOf('/') + 1)), campo);
    }
    if (e.has("enum")) return e.path("enum").get(0).asString();
    String tipo = e.path("type").asString("object");
    return switch (tipo) {
      case "array" -> List.of(preencher(esquemas, e.path("items"), campo));
      case "integer", "number" ->
          campo.equals("professorId")
              ? titular
              : campo.startsWith("aluno")
                  ? aluno
                  : campo.startsWith("turma") || campo.equals("destino")
                      ? turma
                      : campo.equals("ano")
                          ? HOJE.getYear()
                          : Math.max(1, e.path("minimum").asInt(1));
      case "boolean" -> true;
      case "string" ->
          campo.matches("(?i).*(data|dia|inicio|fim|falta|em|nascimento|entrada)")
                  || e.path("format").asString().equals("date")
              ? HOJE.toString()
              : campo.equals("idioma") ? "Inglês" : "invadido";
      default -> {
        var m = new LinkedHashMap<String, Object>();
        e.path("properties")
            .properties()
            .forEach(p -> m.put(p.getKey(), preencher(esquemas, p.getValue(), p.getKey())));
        // Junto de um dia, início e fim são horas.
        if ((m.containsKey("data") || m.containsKey("dia")) && m.containsKey("inicio")) {
          m.put("inicio", "09:00");
          m.put("fim", "10:00");
          // Amanhã: depois das nove, marcar para hoje seria recusado pela hora.
          m.replace("data", HOJE.plusDays(1).toString());
        }
        yield m;
      }
    };
  }

  @Test
  void pedidoBemFeitoSobreOutraTurmaTambemERecusado() throws IOException {
    Cliente professor = como(Cargo.PROFESSOR);
    JsonNode esquemas = contrato().path("components").path("schemas");
    String antes = retrato();
    var tortos = new ArrayList<String>();
    for (Rota r : rotas()) {
      if (r.corpo().isMissingNode()
          || !r.de(
              "/api/turmas",
              "/api/alunos",
              "/api/reposicoes",
              "/api/clube",
              "/api/thematic",
              "/api/champions",
              "/api/documentos",
              "/api/correcoes",
              "/api/matriculas")) continue;
      Object corpo = preencher(esquemas, r.corpo(), "");
      var x = professor.pedir(r.metodo(), endereco(r), corpo);
      if (x.codigo().equals("dados_invalidos")) tortos.add(r.metodo() + " " + r.modelo());
      // A falta é de outra turma: para este professor ela não existe.
      else if (!x.codigo().equals("reposicao_sem_falta"))
        assertThat(x.status()).as(r.metodo() + " " + r.modelo()).isIn(403, 404);
    }
    // Recusado só pelo formato não provaria nada.
    assertThat(tortos).isEmpty();
    assertThat(retrato()).isEqualTo(antes);
  }

  private String retrato() {
    return dono.sql(
            "SELECT (SELECT count(*) FROM auditoria WHERE acao <> 'CONSULTOU') || '/' || (SELECT"
                + " count(*) FROM movimento)")
        .query(String.class)
        .single();
  }
}
