package br.com.cca.gestao.alunos;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.valor.Datas;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class AlunosTest extends ComServidor {
  private static final String ROTA = "/api/alunos";
  private static final String CPF = "52998224725";

  static Map<String, Object> aluno(String nome, Object... campos) {
    Map<String, Object> a = new HashMap<>();
    a.put("nome", nome);
    a.put("nascimento", "1990-05-10");
    a.put("cpf", "");
    a.put("genero", "");
    a.put("telefone", "");
    a.put("email", "");
    a.put("endereco", endereco(""));
    a.put("entrada", "2026-02-01");
    a.put("observacao", "");
    a.put("responsaveis", List.of());
    for (int i = 0; i < campos.length; i += 2) a.put((String) campos[i], campos[i + 1]);
    return a;
  }

  private static Map<String, Object> endereco(String rua) {
    return Map.of(
        "cep",
        "",
        "logradouro",
        rua,
        "numero",
        "",
        "complemento",
        "",
        "bairro",
        "",
        "cidade",
        "",
        "uf",
        "");
  }

  private static Map<String, Object> responsavel(Object id, String nome, String telefone) {
    Map<String, Object> r = new HashMap<>();
    r.put("responsavelId", id);
    r.put("nome", nome);
    r.put("telefone", telefone);
    r.put("email", "");
    r.put("parentesco", "MAE");
    r.put("principal", true);
    r.put("recebeComunicados", true);
    return r;
  }

  private static String crianca() {
    return Datas.hoje().minusYears(9).toString();
  }

  private static JsonNode criar(Cliente c, Map<String, Object> a) {
    var r = c.pedir("POST", ROTA, a);
    assertThat(r.status()).as(r.corpo().toString()).isEqualTo(200);
    return r.corpo();
  }

  @Test
  void cadastraComCodigoEmSequenciaESemDadoPessoalNaAuditoria() {
    Cliente c = como(Cargo.SECRETARIA);
    JsonNode a =
        criar(
            c,
            aluno(
                "  João   Teste ",
                "cpf",
                "529.982.247-25",
                "endereco",
                endereco("Rua Sigilosa"),
                "observacao",
                "Anotação reservada"));
    assertThat(a.path("codigo").asString()).isEqualTo("CCA0001");
    assertThat(a.path("nome").asString()).isEqualTo("João Teste");
    assertThat(a.path("situacao").asString()).isEqualTo("ATIVO");
    assertThat(a.path("restrito").asBoolean()).isFalse();
    assertThat(criar(c, aluno("Maria Teste")).path("codigo").asString()).isEqualTo("CCA0002");
    String rota = ROTA + "/" + a.path("id").asLong();
    var m = c.pedir("PUT", rota, aluno("João Teste", "cpf", CPF, "observacao", "Outra")).corpo();
    assertThat(c.get(rota).corpo()).isEqualTo(m);
    assertThat(c.get(ROTA).corpo()).hasSize(2);
    String tudo =
        String.join("", dono.sql("SELECT campos::text FROM auditoria").query(String.class).list());
    assertThat(tudo)
        .contains("observacao", "endereco")
        .doesNotContain(CPF, "Sigilosa", "reservada", "Outra");
    // A direção vê de quem é, com o nome buscado na hora.
    assertThat(como(Cargo.DIRECAO).get("/api/seguranca/auditoria").corpo().toString())
        .contains("João Teste (CCA0001)");
  }

  @Test
  void menorPrecisaDeResponsavelComTelefone() {
    Cliente c = como(Cargo.SECRETARIA);
    assertThat(c.pedir("POST", ROTA, aluno("Kid", "nascimento", crianca())).codigo())
        .isEqualTo("responsavel_obrigatorio");
    var mae = responsavel(null, "Mãe Teste", "(61) 99999-0000");
    JsonNode a = criar(c, aluno("Kid", "nascimento", crianca(), "responsaveis", List.of(mae)));
    long id = a.path("responsaveis").get(0).path("responsavelId").asLong();
    // Irmão usa o mesmo cadastro, e o contato vem dele.
    JsonNode b =
        criar(
            c,
            aluno(
                "Irmã",
                "nascimento",
                crianca(),
                "responsaveis",
                List.of(responsavel(id, "Outro nome", ""))));
    assertThat(b.path("responsaveis").get(0).path("nome").asString()).isEqualTo("Mãe Teste");
    JsonNode r = c.get("/api/responsaveis/" + id).corpo();
    assertThat(r.path("alunos")).hasSize(2);
    assertThat(c.get("/api/responsaveis").corpo()).hasSize(1);

    var dados =
        new HashMap<>(
            Map.of("nome", "Mãe Nova", "telefone", "", "email", "", "endereco", endereco("")));
    assertThat(c.pedir("PUT", "/api/responsaveis/" + id, dados).codigo())
        .isEqualTo("responsavel_obrigatorio");
    dados.put("telefone", "6133334444");
    assertThat(c.pedir("PUT", "/api/responsaveis/" + id, dados).status()).isEqualTo(200);
    assertThat(c.get(ROTA + "/" + b.path("id").asLong()).corpo().toString()).contains("Mãe Nova");
  }

  @Test
  void trocarSoOsResponsaveisTambemFicaNaAuditoria() {
    Cliente c = como(Cargo.SECRETARIA);
    long id = criar(c, aluno("Adulto")).path("id").asLong();
    long antes = contar("auditoria WHERE registro_tipo = 'aluno'");
    var pai = responsavel(null, "Pai Teste", "6133334444");
    var tio = responsavel(null, "Tio Teste", "6133335555");
    tio.put("principal", false);
    c.pedir("PUT", ROTA + "/" + id, aluno("Adulto", "responsaveis", List.of(pai, tio)));
    assertThat(contar("auditoria WHERE registro_tipo = 'aluno'")).isEqualTo(antes + 1);
    assertThat(contar("auditoria WHERE campos::text LIKE '%responsaveis%'")).isEqualTo(1);

    // Inverter a ordem e o principal não esbarra nas travas do banco.
    var r = c.get(ROTA + "/" + id).corpo().path("responsaveis");
    var novoPai = responsavel(r.get(0).path("responsavelId").asLong(), "", "");
    var novoTio = responsavel(r.get(1).path("responsavelId").asLong(), "", "");
    novoPai.put("principal", false);
    var m =
        c.pedir("PUT", ROTA + "/" + id, aluno("Adulto", "responsaveis", List.of(novoTio, novoPai)));
    assertThat(m.status()).isEqualTo(200);
    assertThat(m.corpo().path("responsaveis").get(0).path("nome").asString())
        .isEqualTo("Tio Teste");
  }

  @Test
  void naoCadastraAMesmaPessoaDuasVezes() throws Exception {
    Cliente c = como(Cargo.SECRETARIA);
    criar(c, aluno("José Ávila"));
    var r = c.pedir("POST", ROTA, aluno("jose  avila"));
    assertThat(r.codigo()).isEqualTo("aluno_repetido");
    assertThat(r.corpo().toString()).contains("CCA0001");
    criar(c, aluno("José Ávila", "nascimento", "1991-05-10", "cpf", CPF));
    assertThat(c.pedir("POST", ROTA, aluno("Outro Nome", "cpf", CPF)).codigo())
        .isEqualTo("aluno_repetido");

    List<Callable<Integer>> juntos = new ArrayList<>();
    for (int i = 0; i < 4; i++) {
      Cliente x = como(Cargo.SECRETARIA);
      juntos.add(() -> x.pedir("POST", ROTA, aluno("Ao Mesmo Tempo")).status());
    }
    try (var varios = Executors.newFixedThreadPool(4)) {
      var respostas = new ArrayList<Integer>();
      for (var f : varios.invokeAll(juntos)) respostas.add(f.get());
      assertThat(respostas).containsExactlyInAnyOrder(200, 409, 409, 409);
    }
  }

  @Test
  void recusaDadoErrado() {
    Cliente c = como(Cargo.SECRETARIA);
    var mae = responsavel(null, "Mãe", "6133334444");
    var semParentesco = new HashMap<>(mae);
    semParentesco.put("parentesco", "VIZINHA");
    for (var e :
        List.of(
            aluno(" "),
            aluno("X", "nascimento", "2999-01-01"),
            aluno("X", "nascimento", ""),
            aluno("X", "entrada", "ontem"),
            aluno("X", "cpf", "123"),
            aluno("X", "genero", "Z"),
            aluno("X", "telefone", "12"),
            aluno("X", "email", "x"),
            aluno("X", "responsaveis", List.of(semParentesco)),
            aluno("X", "responsaveis", List.of(mae, mae)),
            aluno("X", "responsaveis", List.of(responsavel(999, "", "")))))
      assertThat(c.pedir("POST", ROTA, e).status()).as(e.toString()).isEqualTo(400);
    assertThat(contar("aluno")).isZero();
    assertThat(contar("responsavel")).isZero();
  }

  @Test
  void idiomasTesteERetorno() {
    Cliente c = como(Cargo.SECRETARIA);
    String rota = ROTA + "/" + criar(c, aluno("Estudante")).path("id").asLong();
    Map<String, Object> ingles = new HashMap<>(Map.of("idioma", "Inglês", "livroId", 1));
    ingles.put("teste", null);
    var r = c.pedir("POST", rota + "/idiomas", ingles);
    assertThat(r.corpo().path("percursos").get(0).path("situacao").asString())
        .isEqualTo("EM_CURSO");
    assertThat(c.pedir("POST", rota + "/idiomas", ingles).codigo()).isEqualTo("idioma_em_curso");
    // Livro de outro idioma, e livro que não está disponível.
    assertThat(c.pedir("POST", rota + "/idiomas", com(ingles, "livroId", 9)).status())
        .isEqualTo(400);
    assertThat(c.pedir("POST", rota + "/idiomas", com(ingles, "livroId", 21)).status())
        .isEqualTo(400);

    r = c.pedir("POST", rota + "/situacao", Map.of("situacao", "INATIVO"));
    assertThat(r.corpo().path("percursos").get(0).path("situacao").asString())
        .isEqualTo("INTERROMPIDO");
    assertThat(c.pedir("POST", rota + "/idiomas", ingles).codigo()).isEqualTo("aluno_inativo");
    r = c.pedir("POST", rota + "/situacao", Map.of("situacao", "ATIVO"));
    assertThat(r.corpo().path("exigeNivelamento").asBoolean()).isTrue();
    assertThat(c.pedir("POST", rota + "/idiomas", ingles).codigo())
        .isEqualTo("nivelamento_obrigatorio");

    Map<String, Object> teste =
        Map.of(
            "data",
            "2026-03-01",
            "nivel",
            "A2",
            "resultado",
            "Bom",
            "aplicadoPor",
            "Teste",
            "observacao",
            "");
    assertThat(
            c.pedir("POST", rota + "/idiomas", com(ingles, "teste", com(teste, "nivel", "Z")))
                .status())
        .isEqualTo(400);
    r = c.pedir("POST", rota + "/idiomas", com(com(ingles, "livroId", 2), "teste", teste));
    assertThat(r.corpo().path("exigeNivelamento").asBoolean()).isFalse();
    assertThat(r.corpo().path("nivelamentos")).hasSize(1);
    assertThat(r.corpo().path("percursos")).hasSize(1);
    assertThat(r.corpo().path("percursos").get(0).path("livroId").asInt()).isEqualTo(2);
    r = c.pedir("POST", rota + "/idiomas/interromper", Map.of("idioma", "Inglês"));
    assertThat(r.corpo().path("movimentos").toString())
        .contains("INATIVACAO", "RETORNO", "NIVELAMENTO", "IDIOMA_INTERROMPIDO");
    assertThat(c.pedir("POST", rota + "/idiomas/interromper", Map.of("idioma", "Inglês")).status())
        .isEqualTo(404);
  }

  private static Map<String, Object> com(Map<String, Object> m, String campo, Object valor) {
    Map<String, Object> n = new HashMap<>(m);
    n.put(campo, valor);
    return n;
  }

  @Test
  void anotacoesSaoDeQuemEscreveu() {
    Cliente s = como(Cargo.SECRETARIA);
    String rota = ROTA + "/" + criar(s, aluno("Anotado")).path("id").asLong() + "/anotacoes";
    Cliente c = como(Cargo.COORDENACAO);
    var r = c.pedir("POST", rota, Map.of("texto", " Conversa com a família "));
    assertThat(r.corpo().path("lista").get(0).path("texto").asString())
        .isEqualTo("Conversa com a família");
    String uma = rota + "/" + r.corpo().path("lista").get(0).path("id").asLong();
    assertThat(s.get(rota).corpo().path("podeEscrever").asBoolean()).isFalse();
    assertThat(s.pedir("PUT", uma, Map.of("texto", "x")).status()).isEqualTo(403);
    // A direção exclui, mas não reescreve o que outra pessoa disse. Só o administrador (D128).
    Cliente d = como(Cargo.DIRECAO);
    assertThat(d.pedir("PUT", uma, Map.of("texto", "x")).status()).isEqualTo(403);
    assertThat(c.pedir("PUT", uma, Map.of("texto", " ")).status()).isEqualTo(400);
    assertThat(
            c.pedir("PUT", uma, Map.of("texto", "Nova"))
                .corpo()
                .path("lista")
                .get(0)
                .path("editadaEm")
                .isNull())
        .isFalse();
    assertThat(como(Cargo.ADMINISTRADOR).pedir("PUT", uma, Map.of("texto", "Corrigida")).status())
        .isEqualTo(200);
    assertThat(d.pedir("DELETE", uma, null).corpo().path("lista")).isEmpty();
    assertThat(contar("auditoria WHERE campos::text LIKE '%família%'")).isZero();
  }

  @Test
  void professorNaoVeAlunoQueNaoEDele() {
    long id = criar(como(Cargo.SECRETARIA), aluno("De Outra Turma")).path("id").asLong();
    Cliente p = como(Cargo.PROFESSOR);
    assertThat(p.get(ROTA).corpo()).isEmpty();
    assertThat(p.get(ROTA + "/" + id).status()).isEqualTo(404);
    assertThat(p.get(ROTA + "/" + id + "/anotacoes").status()).isEqualTo(404);
    assertThat(p.pedir("POST", ROTA + "/" + id + "/anotacoes", Map.of("texto", "x")).status())
        .isEqualTo(404);
    assertThat(p.get("/api/responsaveis").status()).isEqualTo(403);
    assertThat(p.pedir("POST", ROTA, aluno("Novo")).status()).isEqualTo(403);
  }
}
