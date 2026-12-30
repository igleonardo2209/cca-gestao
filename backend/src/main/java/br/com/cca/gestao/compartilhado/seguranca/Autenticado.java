package br.com.cca.gestao.compartilhado.seguranca;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** Basta ter entrado: a rota só mexe no que é da própria pessoa. */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface Autenticado {
  /** Atende também quem ainda precisa trocar a senha. */
  boolean comSenhaPendente() default false;
}
