package br.com.cca.gestao.alunos.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import br.com.cca.gestao.compartilhado.auditoria.Mascarado;
import br.com.cca.gestao.compartilhado.auditoria.Sigiloso;
import br.com.cca.gestao.compartilhado.valor.Endereco;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Version;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Responsável por um ou mais alunos: irmãos usam o mesmo cadastro. */
@Entity
public class Responsavel implements Auditavel {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private String nome;

  @Mascarado(Mascarado.Tipo.TELEFONE)
  private String telefone;

  @Mascarado(Mascarado.Tipo.EMAIL)
  private String email;

  @Sigiloso
  @JdbcTypeCode(SqlTypes.JSON)
  private Endereco endereco;

  private boolean anonimizado;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Responsavel() {}

  public Responsavel(String nome, String telefone, String email, Endereco endereco) {
    mudar(nome, telefone, email, endereco);
  }

  public final void mudar(String nome, String telefone, String email, Endereco endereco) {
    this.nome = nome;
    this.telefone = telefone;
    this.email = email;
    this.endereco = endereco;
  }

  /** Sem volta. */
  public void anonimizar(String nome) {
    mudar(nome, "", "", Endereco.VAZIO);
    anonimizado = true;
  }

  public Long id() {
    return id;
  }

  public String nome() {
    return nome;
  }

  public String telefone() {
    return telefone;
  }

  public String email() {
    return email;
  }

  public Endereco endereco() {
    return endereco;
  }

  public boolean anonimizado() {
    return anonimizado;
  }

  @Override
  public Registro registro() {
    return new Registro(
        "alunos",
        "responsavel",
        id.toString(),
        "responsaveis",
        id,
        "",
        "/alunos/responsaveis/" + id);
  }
}
