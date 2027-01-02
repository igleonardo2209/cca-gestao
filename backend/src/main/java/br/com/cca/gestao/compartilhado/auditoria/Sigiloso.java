package br.com.cca.gestao.compartilhado.auditoria;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * A auditoria diz só que o campo mudou, sem o conteúdo: senha, endereço, texto livre sobre a
 * pessoa.
 */
@Target(ElementType.FIELD)
@Retention(RetentionPolicy.RUNTIME)
public @interface Sigiloso {
  /** Nome do campo na tela, quando é diferente do nome no código. */
  String value() default "";
}
