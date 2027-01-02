package br.com.cca.gestao.alunos;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComServidor;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.dhatim.fastexcel.Workbook;
import org.dhatim.fastexcel.reader.ReadableWorkbook;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class ImportacaoTest extends ComServidor {
  private static final String ROTA = "/api/alunos/importacao";
  private static final List<Object> CABECALHO =
      List.of(
          "CPF",
          "Nome completo*",
          "DATA DE NASCIMENTO",
          "Responsavel",
          "Parentesco",
          "Telefone do responsável",
          "CEP");

  @SafeVarargs
  private static byte[] planilha(List<Object>... linhas) throws Exception {
    var saida = new ByteArrayOutputStream();
    try (var livro = new Workbook(saida, "Teste", "1.0")) {
      var folha = livro.newWorksheet("Alunos");
      for (int i = 0; i < linhas.length; i++)
        for (int j = 0; j < linhas[i].size(); j++) {
          Object v = linhas[i].get(j);
          if (v instanceof Number n) folha.value(i, j, n);
          else folha.value(i, j, v.toString());
        }
    }
    return saida.toByteArray();
  }

  @Test
  void confereSemGravarEDepoisGravaSoOsBons() throws Exception {
    Cliente c = como(Cargo.SECRETARIA);
    byte[] arquivo =
        planilha(
            CABECALHO,
            // CPF com zero à esquerda e data, como o Excel guarda quando são números.
            List.of(new BigDecimal("1234567890"), "Ana Um", 33003, "", "", "", 1310100),
            List.of("", "Beto Dois", "15/03/2019", "Mãe Só", "mãe", "(61) 99999-0000", ""),
            List.of("", "", "", "", "", "", ""),
            List.of("", "Caio Três", "15/03/2018", "mae so", "Mãe", "61999990000", ""),
            List.of("", "beto dois", "15/03/2019", "Mãe Só", "Mãe", "61999990000", ""),
            List.of("111", "", "31/02/2000", "", "", "", ""));
    var r = c.enviar(ROTA, "arquivo", arquivo);
    assertThat(r.status()).as(r.corpo().toString()).isEqualTo(200);
    JsonNode l = r.corpo();
    assertThat(l).hasSize(5);
    assertThat(l.get(0).path("dados").path("cpf").asString()).isEqualTo("01234567890");
    assertThat(l.get(0).path("dados").path("nascimento").asString()).isEqualTo("1990-05-10");
    assertThat(l.get(0).path("dados").path("endereco").path("cep").asString())
        .isEqualTo("01310100");
    assertThat(l.get(0).path("erros")).isEmpty();
    assertThat(l.get(2).path("numero").asInt()).isEqualTo(5);
    assertThat(l.get(3).path("duplicado").asString()).isEqualTo("planilha");
    assertThat(l.get(4).path("erros").toString())
        .isEqualTo("[\"erro_nome\",\"erro_nascimento\",\"erro_cpf\"]");
    assertThat(contar("aluno")).isZero();

    // O que a tela devolve é conferido de novo, mesmo que diga que está tudo certo.
    String adulterado = l.toString().replaceAll("\"erros\":\\[[^\\]]*\\]", "\"erros\":[]");
    var feito = c.pedir("POST", ROTA + "/confirmar", adulterado);
    assertThat(feito.corpo().path("importados")).hasSize(3);
    assertThat(feito.corpo().path("ignorados").asInt()).isEqualTo(2);
    assertThat(contar("responsavel")).as("irmãos usam um cadastro só").isEqualTo(1);
    assertThat(contar("movimento WHERE tipo = 'IMPORTACAO'")).isEqualTo(3);
    assertThat(c.enviar(ROTA, "arquivo", arquivo).corpo().get(0).path("duplicado").asString())
        .isEqualTo("CCA0001");
  }

  @Test
  void recusaArquivoQueNaoServe() throws Exception {
    Cliente c = como(Cargo.SECRETARIA);
    assertThat(c.enviar(ROTA, "arquivo", "nome;nascimento".getBytes()).codigo())
        .isEqualTo("planilha_ilegivel");
    assertThat(c.enviar(ROTA, "arquivo", planilha(CABECALHO)).codigo()).isEqualTo("planilha_vazia");
    var r = c.enviar(ROTA, "arquivo", planilha(List.of("Nome completo")));
    assertThat(r.codigo()).isEqualTo("planilha_colunas");
    assertThat(r.corpo().toString()).contains("Data de nascimento");
    assertThat(c.enviar(ROTA, "arquivo", new byte[2 * 1024 * 1024 + 1]).codigo())
        .isEqualTo("planilha_grande");

    // Pequeno por fora, enorme por dentro.
    var bomba = new ByteArrayOutputStream();
    try (var z = new ZipOutputStream(bomba)) {
      z.putNextEntry(new ZipEntry("xl/worksheets/sheet1.xml"));
      byte[] zeros = new byte[1024 * 1024];
      for (int i = 0; i < 60; i++) z.write(zeros);
    }
    assertThat(bomba.size()).isLessThan(200_000);
    assertThat(c.enviar(ROTA, "arquivo", bomba.toByteArray()).codigo())
        .isEqualTo("planilha_grande");
    assertThat(como(Cargo.PROFESSOR).enviar(ROTA, "arquivo", planilha(CABECALHO)).status())
        .isEqualTo(403);
  }

  @Test
  void oModeloAbreEPassaNaConferencia() throws Exception {
    byte[] modelo = importacao.modelo();
    try (var livro = new ReadableWorkbook(new ByteArrayInputStream(modelo))) {
      assertThat(livro.getFirstSheet().read()).hasSize(2);
    }
    var l = como(Cargo.SECRETARIA).enviar(ROTA, "arquivo", modelo).corpo();
    assertThat(l).hasSize(1);
    assertThat(l.get(0).path("erros")).isEmpty();
    assertThat(l.get(0).path("dados").path("responsaveis").get(0).path("parentesco").asString())
        .isEqualTo("MAE");
  }

  @org.springframework.beans.factory.annotation.Autowired
  private br.com.cca.gestao.alunos.aplicacao.Importacao importacao;

  @Test
  void milAlunosDeUmaVez() throws Exception {
    var linhas = new java.util.ArrayList<List<Object>>();
    linhas.add(CABECALHO);
    for (int i = 0; i < 1000; i++)
      linhas.add(
          List.of(
              "",
              "Aluno " + i,
              "15/03/2015",
              "Mãe " + i / 2,
              "mãe",
              "6190000" + (1000 + i / 2),
              ""));
    @SuppressWarnings("unchecked")
    byte[] arquivo = planilha(linhas.toArray(new List[0]));
    Cliente c = como(Cargo.SECRETARIA);
    long antes = System.nanoTime();
    var l = c.enviar(ROTA, "arquivo", arquivo).corpo();
    long conferiu = System.nanoTime();
    var r = c.pedir("POST", ROTA + "/confirmar", l);
    long gravou = System.nanoTime();
    assertThat(r.corpo().path("importados"))
        .as(r.corpo().toString().substring(0, 80))
        .hasSize(1000);
    assertThat(contar("responsavel")).isEqualTo(500);
    assertThat(c.get("/api/alunos").corpo()).hasSize(1000);
    long listou = System.nanoTime();
    System.out.printf(
        "TEMPOS conferir %d ms, gravar %d ms, listar %d ms%n",
        (conferiu - antes) / 1_000_000,
        (gravou - conferiu) / 1_000_000,
        (listou - gravou) / 1_000_000);
    assertThat(gravou - conferiu).as("gravar mil alunos").isLessThan(20_000_000_000L);
  }
}
