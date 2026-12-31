package br.com.cca.gestao.compartilhado.avisos;

import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import java.util.Collection;
import java.util.Set;

/**
 * Por onde os módulos avisam as pessoas. Ninguém recebe aviso do que ele mesmo fez, do tipo que
 * desligou ou depois de perder o acesso. O aviso é gravado junto com a ação: se ela falha, ele não
 * existe.
 */
public interface Avisos {
  /**
   * @param autor {@code null} quando foi o sistema
   */
  void aQuemPode(String permissao, Aviso aviso, UsuarioAtual autor);

  /** A quem é de um destes cargos e tem a permissão. */
  void aosCargos(Set<Cargo> cargos, String permissao, Aviso aviso, UsuarioAtual autor);

  void aEquipe(Collection<Long> colaboradores, Aviso aviso, UsuarioAtual autor);

  /** Mudou algo que cada central confere sozinha: as telas abertas conferem agora. */
  void haNovidade();

  /** O motivo acabou: sai das não lidas de todos e pode ser avisado de novo se voltar. */
  void darBaixa(String chave);

  /** O mesmo, só para esta pessoa. */
  void darBaixa(String chave, UsuarioAtual quem);

  /** O mesmo, só para quem é de um destes cargos. */
  void darBaixa(String chave, Set<Cargo> cargos);

  /** A pessoa já viu o que o aviso mostra. Diferente da baixa, não volta a ser avisado. */
  void marcarLido(String chave, UsuarioAtual quem);

  /** O registro saiu do sistema: o aviso não teria o que abrir. */
  void retirar(String chave);
}
