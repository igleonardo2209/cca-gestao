package br.com.cca.gestao;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Banco;
import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.Publico;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.servers.Server;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import org.junit.jupiter.api.Test;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springdoc.core.customizers.OperationCustomizer;
import org.springdoc.webmvc.api.OpenApiWebMvcResource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.web.method.HandlerMethod;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.SerializationFeature;
import tools.jackson.databind.json.JsonMapper;

/**
 * O contrato da API, em {@code docs/api/openapi.json}, sai do próprio código. Mudou uma rota ou um
 * campo sem gerar de novo, este teste falha. Para gerar: {@code CONTRATO=gravar mvn test
 * -Dtest=ContratoTest}.
 */
@SpringBootTest(
    properties = {"contrato=true", "springdoc.use-fqn=true", "springdoc.paths-to-match=/api/**"})
@ContextConfiguration(initializers = Banco.class)
class ContratoTest {
  private static final Path ARQUIVO = Path.of("../docs/api/openapi.json");
  private static final JsonMapper JSON =
      JsonMapper.builder().enable(SerializationFeature.INDENT_OUTPUT).build();

  @Autowired private OpenApiWebMvcResource gerador;

  /** Cada rota diz de que módulo é e o que exige de quem chama. */
  @TestConfiguration
  static class Escrita {
    @Bean
    OpenApiCustomizer capa() {
      return api -> {
        api.info(new Info().title("CCA Gestão").version("1"));
        api.servers(List.of(new Server().url("/")));
      };
    }

    @Bean
    OperationCustomizer rota() {
      return (operacao, metodo) -> {
        String classe = metodo.getBeanType().getSimpleName();
        String modulo = metodo.getBeanType().getPackageName().split("\\.")[4];
        operacao.operationId(classe + "." + assinatura(metodo));
        operacao.tags(List.of(modulo));
        operacao.description(exigencia(metodo));
        return operacao;
      };
    }

    private static String assinatura(HandlerMethod m) {
      long iguais =
          Arrays.stream(m.getBeanType().getDeclaredMethods())
              .filter(o -> o.getName().equals(m.getMethod().getName()))
              .count();
      return m.getMethod().getName() + (iguais > 1 ? m.getMethod().getParameterCount() : "");
    }

    private static String exigencia(HandlerMethod m) {
      Exige e = m.getMethodAnnotation(Exige.class);
      if (e == null) return m.hasMethodAnnotation(Publico.class) ? "Sem sessão" : "Só a sessão";
      return "Permissão "
          + e.value()
          + (e.todasTurmas() ? ", em todas as turmas" : "")
          + (e.naTv() ? "; também a conta da TV" : "");
    }
  }

  @Test
  void contratoPublicadoEODoCodigo() throws Exception {
    JsonNode atual =
        JSON.readTree(
            gerador.openapiJson(new MockHttpServletRequest(), "/v3/api-docs", Locale.ROOT));
    if ("gravar".equals(System.getenv("CONTRATO"))) {
      Files.createDirectories(ARQUIVO.getParent());
      Files.writeString(ARQUIVO, JSON.writeValueAsString(atual) + "\n");
    }
    assertThat(JSON.readTree(Files.readString(ARQUIVO))).isEqualTo(atual);
  }
}
