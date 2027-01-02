package br.com.cca.gestao.compartilhado.valor;

import org.springframework.boot.jackson.JacksonComponent;
import tools.jackson.core.JsonParser;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.deser.jdk.StringDeserializer;
import tools.jackson.databind.deser.std.StdScalarDeserializer;

/**
 * Todo texto que chega passa por aqui. Recusa o que nenhum teclado produz e o banco ou a
 * conferência da senha não aceitam: o caractere nulo e meia letra de um par (D130).
 */
@JacksonComponent
class TextoRecebido extends StdScalarDeserializer<String> {
  TextoRecebido() {
    super(String.class);
  }

  @Override
  public String deserialize(JsonParser p, DeserializationContext c) {
    String s = StringDeserializer.instance.deserialize(p, c);
    if (s != null && s.codePoints().anyMatch(x -> x == 0 || (x >= 0xD800 && x <= 0xDFFF)))
      return (String) c.handleWeirdStringValue(String.class, "", "caractere inválido");
    return s;
  }
}
