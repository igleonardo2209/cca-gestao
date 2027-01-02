package br.com.cca.gestao.alunos.dominio;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import br.com.cca.gestao.compartilhado.auditoria.Mascarado;
import br.com.cca.gestao.compartilhado.auditoria.Sigiloso;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.valor.Endereco;
import br.com.cca.gestao.compartilhado.valor.Texto;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Version;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
public class Aluno implements Auditavel {
  public enum Situacao {
    ATIVO,
    INATIVO,
    DESISTENTE
  }

  /** O que a tela preenche, já conferido. */
  public record Dados(
      String nome,
      LocalDate nascimento,
      String cpf,
      String genero,
      String telefone,
      String email,
      Endereco endereco,
      LocalDate entrada,
      String observacao,
      List<Vinculo> responsaveis) {
    /** Sem dado pessoal em registro que imprima o objeto. */
    @Override
    public String toString() {
      return "Dados[…]";
    }
  }

  @Embeddable
  public record Vinculo(
      long responsavelId,
      @Enumerated(EnumType.STRING) Parentesco parentesco,
      boolean principal,
      boolean recebeComunicados) {}

  /** O aluno em um idioma. {@code CONCLUIDO}: aprovado no último livro da sequência. */
  @Embeddable
  public record Percurso(
      long idiomaId, long livroId, @Enumerated(EnumType.STRING) SituacaoPercurso situacao) {}

  public enum SituacaoPercurso {
    EM_CURSO,
    INTERROMPIDO,
    CONCLUIDO
  }

  @Embeddable
  public record Nivelamento(
      long idiomaId,
      LocalDate data,
      String nivel,
      String resultado,
      String aplicadoPor,
      String observacao) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private String codigo;
  private String nome;

  @ForaDaAuditoria("acompanha o nome")
  private String nomeBusca;

  @Sigiloso private LocalDate nascimento;

  @Mascarado(Mascarado.Tipo.CPF)
  private String cpf;

  private String genero;

  @Mascarado(Mascarado.Tipo.TELEFONE)
  private String telefone;

  @Mascarado(Mascarado.Tipo.EMAIL)
  private String email;

  @Sigiloso
  @JdbcTypeCode(SqlTypes.JSON)
  private Endereco endereco;

  private LocalDate entrada;
  @Sigiloso private String observacao;

  @Enumerated(EnumType.STRING)
  private Situacao situacao = Situacao.ATIVO;

  private boolean exigeNivelamento;
  private boolean anonimizado;

  @Sigiloso
  @ElementCollection
  @CollectionTable(name = "aluno_responsavel", joinColumns = @JoinColumn(name = "aluno_id"))
  @OrderColumn(name = "ordem")
  @Fetch(FetchMode.SUBSELECT)
  private List<Vinculo> responsaveis = new ArrayList<>();

  @Sigiloso
  @ElementCollection
  @CollectionTable(name = "percurso", joinColumns = @JoinColumn(name = "aluno_id"))
  @OrderColumn(name = "ordem")
  @Fetch(FetchMode.SUBSELECT)
  private List<Percurso> percursos = new ArrayList<>();

  @Sigiloso
  @ElementCollection
  @CollectionTable(name = "nivelamento", joinColumns = @JoinColumn(name = "aluno_id"))
  @OrderColumn(name = "ordem")
  @Fetch(FetchMode.SUBSELECT)
  private List<Nivelamento> nivelamentos = new ArrayList<>();

  @Version
  @ForaDaAuditoria("controle de gravação simultânea")
  private int versao;

  protected Aluno() {}

  public Aluno(String codigo, Dados d) {
    this.codigo = codigo;
    mudar(d);
  }

  public final void mudar(Dados d) {
    nome = d.nome;
    nomeBusca = Texto.semAcento(d.nome);
    nascimento = d.nascimento;
    cpf = d.cpf;
    genero = d.genero;
    telefone = d.telefone;
    email = d.email;
    endereco = d.endereco;
    entrada = d.entrada;
    observacao = d.observacao;
    if (!responsaveis.equals(d.responsaveis)) {
      responsaveis.clear();
      responsaveis.addAll(d.responsaveis);
    }
  }

  /** Sem volta. Do nascimento fica o ano, para os números por idade. */
  public void anonimizar(String nome) {
    nivelamentos.replaceAll(
        n -> new Nivelamento(n.idiomaId, n.data, n.nivel, n.resultado, n.aplicadoPor, ""));
    mudar(
        new Dados(
            nome,
            nascimento == null ? null : nascimento.withDayOfYear(1),
            "",
            "",
            "",
            "",
            Endereco.VAZIO,
            entrada,
            "",
            List.of()));
    anonimizado = true;
  }

  /** Quem volta depois de parar faz teste antes de seguir em qualquer idioma. */
  public void mudarSituacao(Situacao nova) {
    if (nova == Situacao.ATIVO) exigeNivelamento = true;
    else
      percursos.replaceAll(p ->
          p.situacao == SituacaoPercurso.EM_CURSO
              ? new Percurso(p.idiomaId, p.livroId, SituacaoPercurso.INTERROMPIDO)
              : p);
    situacao = nova;
  }

  /** Começa ou retoma um idioma. Sem teste, só quem nunca parou. */
  public void definirIdioma(long idiomaId, long livroId, Nivelamento teste) {
    SituacaoPercurso atual = percurso(idiomaId).map(Percurso::situacao).orElse(null);
    if (teste == null) {
      if (exigeNivelamento || atual == SituacaoPercurso.INTERROMPIDO)
        throw new Falha(409, "nivelamento_obrigatorio");
      if (atual == SituacaoPercurso.EM_CURSO) throw new Falha(409, "idioma_em_curso");
    } else {
      nivelamentos.add(teste);
      exigeNivelamento = false;
    }
    trocar(new Percurso(idiomaId, livroId, SituacaoPercurso.EM_CURSO));
  }

  public void interromperIdioma(long idiomaId) {
    Percurso p =
        percurso(idiomaId)
            .filter(x -> x.situacao == SituacaoPercurso.EM_CURSO)
            .orElseThrow(Falha::naoEncontrado);
    trocar(new Percurso(idiomaId, p.livroId, SituacaoPercurso.INTERROMPIDO));
  }

  /** O fechamento de um livro: segue para o próximo, fica no mesmo ou conclui o idioma. */
  public void levar(long idiomaId, long livroId, SituacaoPercurso situacao) {
    trocar(new Percurso(idiomaId, livroId, situacao));
  }

  private void trocar(Percurso novo) {
    for (int i = 0; i < percursos.size(); i++)
      if (percursos.get(i).idiomaId == novo.idiomaId) {
        percursos.set(i, novo);
        return;
      }
    percursos.add(novo);
  }

  public Optional<Percurso> percurso(long idiomaId) {
    return percursos.stream().filter(p -> p.idiomaId == idiomaId).findFirst();
  }

  public Dados dados() {
    return new Dados(
        nome,
        nascimento,
        cpf,
        genero,
        telefone,
        email,
        endereco,
        entrada,
        observacao,
        List.copyOf(responsaveis));
  }

  public Long id() {
    return id;
  }

  public String codigo() {
    return codigo;
  }

  public String nome() {
    return nome;
  }

  public Situacao situacao() {
    return situacao;
  }

  public boolean exigeNivelamento() {
    return exigeNivelamento;
  }

  public boolean anonimizado() {
    return anonimizado;
  }

  public List<Percurso> percursos() {
    return List.copyOf(percursos);
  }

  public List<Nivelamento> nivelamentos() {
    return List.copyOf(nivelamentos);
  }

  @Override
  public Registro registro() {
    return new Registro("alunos", "aluno", id.toString(), "alunos", id, "", "/alunos/" + id);
  }
}
