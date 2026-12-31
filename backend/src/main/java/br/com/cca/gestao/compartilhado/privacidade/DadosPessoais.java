package br.com.cca.gestao.compartilhado.privacidade;

import java.util.List;

/**
 * O que um módulo guarda de uma pessoa. Todo módulo com dado pessoal implementa: é daqui que saem a
 * cópia entregue ao titular e a anonimização.
 */
public interface DadosPessoais {
  default List<Secao> exportar(Titular.Tipo tipo, long id) {
    return List.of();
  }

  /** Tira o que identifica a pessoa e deixa o que conta nos números da escola. */
  default void apagar(Anonimizacao a) {}
}
