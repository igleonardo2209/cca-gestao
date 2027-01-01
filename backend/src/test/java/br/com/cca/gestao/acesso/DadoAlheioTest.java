package br.com.cca.gestao.acesso;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComTurma;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Percorre as rotas do contrato trocando o número do endereço pelo de uma turma e de um aluno de
 * outro professor. Rota nova entra sozinha.
 */
class DadoAlheioTest extends ComTurma {
  private static final String NOME = "Segredo Alheio";
  private static final Pattern PARAMETRO = Pattern.compile("\\{(\\w+)}");

  private record Rota(String metodo, String modelo) {
    boolean de(String... inicios) {
      for (String i : inicios) if (modelo.startsWith(i)) return true;
      return false;
    }
  }

  private long turma;
  private long aluno;

  @BeforeEach
  void preparar() {
    turma = turma("Alheia", pessoa(Cargo.PROFESSOR, "titular"), "14:00", "15:30");
    aluno = aluno(NOME, turma);
    // Aniversariante do mês aparece na TV para todos, de propósito (D115): este não pode ser um.
    dono.sql("UPDATE aluno SET nascimento = ? WHERE id = ?")
        .params(HOJE.plusMonths(6).minusYears(30), aluno)
        .update();
  }

  private static List<Rota> rotas() throws IOException {
    var l = new ArrayList<Rota>();
    Cliente.JSON
        .readTree(Files.readString(Path.of("../docs/api/openapi.json")))
        .path("paths")
        .properties()
        .forEach(p ->
            p.getValue()
                .propertyNames()
                .forEach(m -> l.add(new Rota(m.toUpperCase(), p.getKey()))));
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
}
