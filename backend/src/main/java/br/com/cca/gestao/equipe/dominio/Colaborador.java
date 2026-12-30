package br.com.cca.gestao.equipe.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import br.com.cca.gestao.compartilhado.auditoria.Mascarado;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Version;

/** Pessoa da equipe. O cadastro completo entra com o módulo da equipe. */
@Entity
public class Colaborador implements Auditavel {
  public enum Tipo {
    PROFESSOR,
    FUNCIONARIO,
    /** A TV da recepção (D71): usa a mesma tabela para ter nome e número, mas não é da equipe. */
    PAINEL;

    /** Como as telas e os endereços chamam. */
    public String rota() {
      return switch (this) {
        case PROFESSOR -> "professores";
        case FUNCIONARIO -> "funcionarios";
        case PAINEL -> null;
      };
    }
  }

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private String codigo;

  @Enumerated(EnumType.STRING)
  private Tipo tipo;

  private String nome;

  @Mascarado(Mascarado.Tipo.EMAIL)
  private String email = "";

  private String cargo = "";
  private boolean ativo = true;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Colaborador() {}

  public Colaborador(String codigo, Tipo tipo, String nome, String email, String cargo) {
    this.codigo = codigo;
    this.tipo = tipo;
    this.nome = nome;
    this.email = email;
    this.cargo = cargo;
  }

  public Long id() {
    return id;
  }

  public String codigo() {
    return codigo;
  }

  public Tipo tipo() {
    return tipo;
  }

  public String nome() {
    return nome;
  }

  public String email() {
    return email;
  }

  public String cargo() {
    return cargo;
  }

  public boolean ativo() {
    return ativo;
  }

  @Override
  public Registro registro() {
    if (tipo == Tipo.PAINEL)
      return new Registro(
          "usuarios", "colaborador", id.toString(), "equipe", id, "", "/usuarios/" + id);
    return new Registro(
        tipo.rota(), "colaborador", id.toString(), "equipe", id, "", "/" + tipo.rota() + "/" + id);
  }
}
