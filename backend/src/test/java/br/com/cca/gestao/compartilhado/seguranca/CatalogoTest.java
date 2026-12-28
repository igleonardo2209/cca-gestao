package br.com.cca.gestao.compartilhado.seguranca;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

/** As telas e o servidor precisam falar das mesmas permissões. */
class CatalogoTest {
  @Test
  void igualAoDasTelas() throws Exception {
    String ts = Files.readString(Path.of("../frontend/src/app/features/usuarios/modelos.ts"));
    ts = ts.substring(ts.indexOf("export const CATALOGO"), ts.indexOf("export const PERMISSOES"));
    var m =
        Pattern.compile("ver\\('(\\w+)'(.*?)\\)[,)]|\\{ codigo: '([\\w:]+)'([^}]*)}").matcher(ts);
    List<String> telas = new ArrayList<>();
    while (m.find()) {
      String resto = m.group(1) == null ? m.group(4) : m.group(2);
      telas.add(
          descrever(
              m.group(1) == null ? m.group(3) : m.group(1) + ":ver",
              resto.matches(".*\\bT\\b.*"),
              resto.contains("TODAS"),
              !resto.contains("somente")
                  ? "todos"
                  : resto.contains("COORDENACAO") ? "coord" : "direcao"));
    }
    List<String> servidor =
        Permissoes.CATALOGO.stream()
            .map(p ->
                descrever(
                    p.codigo(),
                    p.porTurma(),
                    p.todasTurmas(),
                    p.somente() == null ? "todos" : p.somente().isEmpty() ? "direcao" : "coord"))
            .toList();
    assertThat(servidor).hasSize(39).isEqualTo(telas);
  }

  private static String descrever(String codigo, boolean porTurma, boolean todas, String somente) {
    return codigo + " " + porTurma + " " + todas + " " + somente;
  }
}
