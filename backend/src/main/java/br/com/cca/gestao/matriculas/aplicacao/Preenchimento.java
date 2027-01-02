package br.com.cca.gestao.matriculas.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.Contato;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.ParaContrato;
import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.Consultas;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Endereco;
import br.com.cca.gestao.compartilhado.valor.Texto;
import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import br.com.cca.gestao.configuracao.aplicacao.ContratoDaEscola;
import br.com.cca.gestao.matriculas.aplicacao.PessoaDigitada.EstadoCivil;
import br.com.cca.gestao.matriculas.infra.ContratosNoBanco;
import br.com.cca.gestao.matriculas.infra.Cursos;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.MissingNode;

/** O formulário já preenchido, com o cadastro e com o último contrato. */
@Service
@Transactional
public class Preenchimento {
  public record DoAluno(
      long id, String codigo, String nome, LocalDate nascimento, String genero, boolean menor) {}

  public record Responsavel(long id, String nome, String telefone) {}

  /**
   * @param modeloId {@code null}: quem faz o contrato escolhe um
   */
  public record Curso(String idioma, String livro, Long modeloId) {}

  public record Modelo(long id, String nome, ContratoDaEscola.Condicoes condicoes) {}

  /**
   * @param renovacao já tem contrato: o mais provável é rematrícula
   * @param aberta ano com rematrícula aberta hoje
   */
  public record Opcoes(
      DoAluno aluno,
      List<Responsavel> responsaveis,
      List<Curso> cursos,
      List<Modelo> modelos,
      PessoaDigitada pessoa,
      boolean renovacao,
      List<Integer> anos,
      Integer aberta) {}

  private final RedatorDeContratos redator;
  private final Cursos cursos;
  private final ContratosNoBanco contratos;
  private final Configuracoes configuracoes;
  private final Consultas consultas;

  Preenchimento(
      RedatorDeContratos redator,
      Cursos cursos,
      ContratosNoBanco contratos,
      Configuracoes configuracoes,
      Consultas consultas) {
    this.redator = redator;
    this.cursos = cursos;
    this.contratos = contratos;
    this.configuracoes = configuracoes;
    this.consultas = consultas;
  }

  /** Mostra CPF e endereço, e por isso conta como consulta ao aluno. */
  public Opcoes opcoes(long alunoId) {
    ParaContrato a = redator.aluno(alunoId);
    ContratoDaEscola c = configuracoes.contrato();
    JsonNode antes =
        contratos
            .ultimo(alunoId)
            .map(ContratosNoBanco.Valido::pessoa)
            .orElse(MissingNode.getInstance());
    consultas.registrar(doAluno(alunoId));
    LocalDate hoje = Datas.hoje();
    return new Opcoes(
        new DoAluno(
            a.id(), a.codigo(), a.nome(), a.nascimento(), a.genero(), RedatorDeContratos.menor(a)),
        a.responsaveis().stream()
            .map(r -> new Responsavel(r.id(), r.nome(), r.telefone()))
            .toList(),
        cursos.de(alunoId).stream()
            .map(x ->
                new Curso(
                    x.idioma(),
                    x.livro(),
                    RedatorDeContratos.modelo(c, x.colecao())
                        .map(ContratoDaEscola.Modelo::id)
                        .orElse(null)))
            .toList(),
        c.modelos().stream().map(m -> new Modelo(m.id(), m.nome(), m.condicoes())).toList(),
        pessoa(a, antes),
        !antes.isMissingNode(),
        RedatorDeContratos.anos(),
        cursos.periodos().stream()
            .filter(p -> Rematriculas.aberto(p, hoje))
            .map(Cursos.Periodo::ano)
            .findFirst()
            .orElse(null));
  }

  static Auditavel.Registro doAluno(long id) {
    return new Auditavel.Registro("alunos", "aluno", "" + id, "alunos", id, "", "/alunos/" + id);
  }

  private static PessoaDigitada pessoa(ParaContrato a, JsonNode antes) {
    List<Contato> l = a.responsaveis();
    Contato r = l.isEmpty() ? null : l.getFirst();
    Endereco casa = r == null || !a.endereco().logradouro().isEmpty() ? a.endereco() : r.endereco();
    Long rid = r == null ? null : r.id();
    JsonNode id = antes.path("responsavelId");
    boolean mesmo =
        !antes.isMissingNode() && Objects.equals(id.isNumber() ? id.asLong() : null, rid);
    return new PessoaDigitada(
        a.cpf(),
        antes.path("rg").asString(""),
        antes.path("orgao").asString(""),
        EstadoCivil.valueOf(antes.path("estadoCivil").asString("SOLTEIRO")),
        antes.path("profissao").asString("ESTUDANTE"),
        Texto.juntar(", ", casa.logradouro(), casa.numero(), casa.complemento()),
        casa.bairro(),
        casa.cep(),
        Texto.juntar(" - ", casa.cidade(), casa.uf()),
        antes.path("residencial").asString(""),
        !a.telefone().isEmpty() || r == null ? a.telefone() : r.telefone(),
        r == null ? "" : r.telefone(),
        l.size() > 1 ? l.get(1).telefone() : "",
        rid,
        mesmo ? antes.path("responsavelCpf").asString("") : "",
        mesmo ? antes.path("responsavelRg").asString("") : "");
  }
}
