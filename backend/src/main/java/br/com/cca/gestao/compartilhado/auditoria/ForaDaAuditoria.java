package br.com.cca.gestao.compartilhado.auditoria;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** Muda sozinho ou já é registrado em outro lugar. Em classe, o motivo precisa estar escrito. */
@Target({ElementType.FIELD, ElementType.TYPE})
@Retention(RetentionPolicy.RUNTIME)
public @interface ForaDaAuditoria {
  String value();
}
