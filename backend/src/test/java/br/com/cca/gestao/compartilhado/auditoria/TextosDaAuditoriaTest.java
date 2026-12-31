package br.com.cca.gestao.compartilhado.auditoria;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.ComServidor;
import jakarta.persistence.Column;
import jakarta.persistence.EntityManagerFactory;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.lang.reflect.Field;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Pattern;
import org.hibernate.engine.spi.SessionFactoryImplementor;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

/** Campo sem nome aparece na tela da auditoria como código. */
class TextosDaAuditoriaTest extends ComServidor {
  private static final Path TEXTOS = Path.of("../frontend/public/i18n/pt-BR.json");
  private static final Path CODIGO = Path.of("src/main/java");
  private static final Pattern CAMPO =
      Pattern.compile("(?:new CampoAuditado|Mudanca\\.\\w+|new Mudanca)\\(\\s*\"(\\w+)\"");
  private static final Pattern MODULO =
      Pattern.compile("new (?:Auditavel\\.)?Registro\\(\\s*\"(\\w+)\"");

  @Autowired private EntityManagerFactory fabrica;

  @Test
  void todoCampoEModuloTemNomeNaTela() throws IOException {
    JsonNode textos = Cliente.JSON.readTree(Files.readString(TEXTOS));
    Set<String> campos = doCodigo(CAMPO);
    campos.addAll(dasEntidades());
    assertThat(campos).hasSizeGreaterThan(50);
    assertThat(campos).allMatch(c -> textos.path("auditoria").has("c_" + c));
    assertThat(doCodigo(MODULO))
        .isNotEmpty()
        .allMatch(m -> textos.path("modulos").has(m) || textos.path("auditoria").has("m_" + m));
  }

  private Set<String> dasEntidades() {
    Set<String> nomes = new TreeSet<>();
    fabrica
        .unwrap(SessionFactoryImplementor.class)
        .getMappingMetamodel()
        .forEachEntityDescriptor(e -> {
          Class<?> classe = e.getMappedClass();
          if (!Auditavel.class.isAssignableFrom(classe)) return;
          for (String p : e.getPropertyNames()) {
            Field campo = campo(classe, p);
            Column coluna = campo.getAnnotation(Column.class);
            if (campo.isAnnotationPresent(ForaDaAuditoria.class)
                || (coluna != null && !coluna.updatable())) continue;
            Sigiloso s = campo.getAnnotation(Sigiloso.class);
            nomes.add(s == null || s.value().isEmpty() ? p : s.value());
          }
        });
    return nomes;
  }

  private static Field campo(Class<?> classe, String nome) {
    try {
      return classe.getDeclaredField(nome);
    } catch (NoSuchFieldException e) {
      throw new IllegalStateException(e);
    }
  }

  private static Set<String> doCodigo(Pattern procurado) throws IOException {
    Set<String> achados = new TreeSet<>();
    try (var arquivos = Files.walk(CODIGO)) {
      arquivos
          .filter(a -> a.toString().endsWith(".java"))
          .forEach(a -> {
            try {
              var m = procurado.matcher(Files.readString(a));
              while (m.find()) achados.add(m.group(1));
            } catch (IOException e) {
              throw new UncheckedIOException(e);
            }
          });
    }
    return achados;
  }
}
