package br.com.cca.gestao.alunos.aplicacao;

import br.com.cca.gestao.alunos.dominio.Parentesco;
import br.com.cca.gestao.compartilhado.valor.Contatos;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Endereco;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** Dados de um aluno como chegam da tela ou da planilha, ainda por conferir. */
public record AlunoEnviado(
    @NotNull @Size(max = 200) String nome,
    @NotNull @Size(max = 200) String nascimento,
    @NotNull @Size(max = 200) String cpf,
    @NotNull @Size(max = 1) String genero,
    @NotNull @Size(max = 200) String telefone,
    @NotNull @Size(max = 254) String email,
    @NotNull @Valid Endereco endereco,
    @NotNull @Size(max = 200) String entrada,
    @NotNull @Size(max = 5000) String observacao,
    @NotNull @Size(max = 10) List<@NotNull @Valid Vinculo> responsaveis) {
  private static final Set<String> GENEROS = Set.of("", "F", "M", "O");
  private static final Set<String> PARENTESCOS =
      Arrays.stream(Parentesco.values()).map(Enum::name).collect(Collectors.toSet());

  /** Com {@code responsavelId} usa um cadastro existente; sem ele, cria um novo. */
  public record Vinculo(
      Long responsavelId,
      @NotNull @Size(max = 200) String nome,
      @NotNull @Size(max = 200) String telefone,
      @NotNull @Size(max = 254) String email,
      @NotNull @Size(max = 20) String parentesco,
      @NotNull Boolean principal,
      @NotNull Boolean recebeComunicados) {
    Vinculo com(Long id, String nome, String telefone, String email) {
      return new Vinculo(id, nome, telefone, email, parentesco, principal, recebeComunicados);
    }

    @Override
    public String toString() {
      return "Vinculo[…]";
    }
  }

  AlunoEnviado limpo() {
    return new AlunoEnviado(
        Contatos.nome(nome),
        nascimento,
        Contatos.digitos(cpf),
        genero,
        Contatos.digitos(telefone),
        email.strip(),
        endereco.limpo(),
        entrada,
        observacao.strip(),
        responsaveis.stream()
            .map(r ->
                r.com(
                    r.responsavelId,
                    Contatos.nome(r.nome),
                    Contatos.digitos(r.telefone),
                    r.email.strip()))
            .toList());
  }

  AlunoEnviado comResponsaveis(List<Vinculo> outros) {
    return new AlunoEnviado(
        nome, nascimento, cpf, genero, telefone, email, endereco, entrada, observacao, outros);
  }

  /** O que está errado, com os mesmos nomes que a conferência da planilha mostra. */
  List<String> problemas() {
    List<String> p = new ArrayList<>();
    boolean nasceu =
        Datas.valida(nascimento) && !Datas.obrigatoria(nascimento).isAfter(Datas.hoje());
    if (nome.isEmpty()) p.add("erro_nome");
    if (!nasceu) p.add("erro_nascimento");
    if (!Datas.valida(entrada)) p.add("erro_entrada");
    if (!Contatos.cpfValido(cpf)) p.add("erro_cpf");
    if (!Stream.concat(Stream.of(telefone), responsaveis.stream().map(Vinculo::telefone))
        .allMatch(Contatos::telefoneValido)) p.add("erro_telefone");
    if (!Stream.concat(Stream.of(email), responsaveis.stream().map(Vinculo::email))
        .allMatch(Contatos::emailValido)) p.add("erro_email");
    if (!endereco.cepValido()) p.add("erro_cep");
    if (!responsaveis.stream()
        .allMatch(r -> !r.nome.isEmpty() && PARENTESCOS.contains(r.parentesco)))
      p.add("erro_responsavel");
    boolean temQuemResponda =
        responsaveis.stream()
            .anyMatch(r -> r.principal && !r.nome.isEmpty() && !r.telefone.isEmpty());
    if (nasceu && Datas.idade(Datas.obrigatoria(nascimento)) < 18 && !temQuemResponda)
      p.add("erro_menor");
    return p;
  }

  boolean generoAceito() {
    return GENEROS.contains(genero);
  }

  /** Sem dado pessoal em registro que imprima o objeto. */
  @Override
  public String toString() {
    return "AlunoEnviado[…]";
  }
}
