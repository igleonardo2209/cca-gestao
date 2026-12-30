package br.com.cca.gestao.equipe.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import br.com.cca.gestao.compartilhado.auditoria.Mascarado;
import br.com.cca.gestao.compartilhado.auditoria.Sigiloso;
import br.com.cca.gestao.compartilhado.valor.Endereco;
import br.com.cca.gestao.compartilhado.valor.Horario;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Version;
import java.time.LocalDate;
import java.util.List;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Pessoa da equipe. */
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

  /** O que a tela preenche, já conferido. */
  public record Dados(
      String nome,
      String cpf,
      LocalDate nascimento,
      String telefone,
      String email,
      Endereco endereco,
      LocalDate admissao,
      LocalDate desligamento,
      boolean ativo,
      String cargo,
      String setor,
      String formacao,
      List<String> idiomas,
      List<Horario> disponibilidade) {
    /** Sem dado pessoal em registro que imprima o objeto. */
    @Override
    public String toString() {
      return "Dados[…]";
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

  @Mascarado(Mascarado.Tipo.CPF)
  private String cpf = "";

  @Sigiloso private LocalDate nascimento;

  @Mascarado(Mascarado.Tipo.TELEFONE)
  private String telefone = "";

  @Sigiloso
  @JdbcTypeCode(SqlTypes.JSON)
  private Endereco endereco = Endereco.VAZIO;

  private LocalDate admissao;
  private LocalDate desligamento;
  private String cargo = "";
  private String setor = "";
  private String formacao = "";
  private List<String> idiomas = List.of();

  @JdbcTypeCode(SqlTypes.JSON)
  private List<Horario> disponibilidade = List.of();

  private boolean ativo = true;

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Colaborador() {}

  public Colaborador(String codigo, Tipo tipo, Dados d) {
    this.codigo = codigo;
    this.tipo = tipo;
    mudar(d);
  }

  /** O começo de um cadastro, feito fora da ficha: a primeira direção e a TV da recepção. */
  public Colaborador(
      String codigo, Tipo tipo, String nome, String email, String cargo, LocalDate admissao) {
    this.codigo = codigo;
    this.tipo = tipo;
    this.nome = nome;
    this.email = email;
    this.cargo = cargo;
    this.admissao = admissao;
  }

  public final void mudar(Dados d) {
    nome = d.nome;
    cpf = d.cpf;
    nascimento = d.nascimento;
    telefone = d.telefone;
    email = d.email;
    endereco = d.endereco;
    admissao = d.admissao;
    desligamento = d.desligamento;
    ativo = d.ativo;
    cargo = d.cargo;
    setor = d.setor;
    formacao = d.formacao;
    // Lista igual não vira mudança na auditoria.
    if (!idiomas.equals(d.idiomas)) idiomas = List.copyOf(d.idiomas);
    if (!disponibilidade.equals(d.disponibilidade)) disponibilidade = List.copyOf(d.disponibilidade);
  }

  public Dados dados() {
    return new Dados(
        nome,
        cpf,
        nascimento,
        telefone,
        email,
        endereco,
        admissao,
        desligamento,
        ativo,
        cargo,
        setor,
        formacao,
        List.copyOf(idiomas),
        List.copyOf(disponibilidade));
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
