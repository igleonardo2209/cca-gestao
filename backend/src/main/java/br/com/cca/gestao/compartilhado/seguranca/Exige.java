package br.com.cca.gestao.compartilhado.seguranca;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Permissão que a rota exige. Rota sem {@link Exige}, {@link Autenticado} ou {@link Publico} é
 * recusada.
 */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface Exige {
  String value();

  /** Só para quem tem a permissão em todas as turmas. */
  boolean todasTurmas() default false;
}
