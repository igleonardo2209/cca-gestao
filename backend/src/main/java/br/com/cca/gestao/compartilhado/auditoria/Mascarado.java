package br.com.cca.gestao.compartilhado.auditoria;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** Aparece em parte na auditoria: o bastante para reconhecer, sem expor. */
@Target(ElementType.FIELD)
@Retention(RetentionPolicy.RUNTIME)
public @interface Mascarado {
  Tipo value();

  enum Tipo {
    CPF,
    TELEFONE,
    EMAIL
  }
}
