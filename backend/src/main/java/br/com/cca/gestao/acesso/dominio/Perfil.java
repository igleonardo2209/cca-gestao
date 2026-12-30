package br.com.cca.gestao.acesso.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Version;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;

/**
 * O que cada cargo pode. A direção tem tudo e não se edita: ninguém tranca a escola do lado de
 * fora.
 */
@Entity
public class Perfil implements Auditavel {
  @Id
  @Enumerated(EnumType.STRING)
  private Cargo cargo;

  @Enumerated(EnumType.STRING)
  private Alcance alcance;

  private List<String> permissoes;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Perfil() {}

  public void mudar(Alcance alcance, Collection<String> permissoes) {
    this.alcance = alcance;
    this.permissoes = new ArrayList<>(permissoes);
  }

  public Cargo cargo() {
    return cargo;
  }

  public Alcance alcance() {
    return alcance;
  }

  public List<String> permissoes() {
    return List.copyOf(permissoes);
  }

  @Override
  public Registro registro() {
    return new Registro(
        "usuarios",
        "perfil",
        cargo.name(),
        null,
        null,
        cargo.name(),
        "/usuarios/permissoes/" + cargo);
  }
}
