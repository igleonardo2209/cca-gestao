package br.com.cca.gestao.matriculas.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.Contato;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.ParaContrato;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Endereco;
import br.com.cca.gestao.compartilhado.valor.Reais;
import br.com.cca.gestao.compartilhado.valor.Texto;
import br.com.cca.gestao.configuracao.aplicacao.CamposDoContrato;
import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import br.com.cca.gestao.configuracao.aplicacao.ContratoDaEscola;
import br.com.cca.gestao.configuracao.aplicacao.ContratoDaEscola.Modelo;
import br.com.cca.gestao.configuracao.aplicacao.Instituicao;
import br.com.cca.gestao.matriculas.infra.ContratosNoBanco;
import br.com.cca.gestao.matriculas.infra.ContratosNoBanco.Escrito;
import br.com.cca.gestao.matriculas.infra.Cursos;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/** Confere o pedido e escreve o contrato inteiro, com os campos já preenchidos. */
@Component
class RedatorDeContratos {
  private static final int MAX_CAMPANHA = 80;

  private record Empresa(
      String nome,
      String razaoSocial,
      String cnpj,
      String endereco,
      String bairro,
      String cidade) {}

  private final CadastroDeAlunos alunos;
  private final Cursos cursos;
  private final ContratosNoBanco contratos;
  private final Configuracoes configuracoes;
  private final JsonMapper json;

  RedatorDeContratos(
      CadastroDeAlunos alunos,
      Cursos cursos,
      ContratosNoBanco contratos,
      Configuracoes configuracoes,
      JsonMapper json) {
    this.alunos = alunos;
    this.cursos = cursos;
    this.contratos = contratos;
    this.configuracoes = configuracoes;
    this.json = json;
  }

  static List<Integer> anos() {
    int ano = Datas.hoje().getYear();
    return List.of(ano, ano + 1);
  }

  static boolean menor(ParaContrato a) {
    return Datas.idade(a.nascimento()) < 18;
  }

  /** O modelo da coleção do livro. Coleção nova, sem modelo: vale o que a pessoa escolher. */
  static Optional<Modelo> modelo(ContratoDaEscola c, String colecao) {
    return c.modelos().stream().filter(m -> m.serve(colecao)).findFirst();
  }

  ParaContrato aluno(long id) {
    return alunos.paraContrato(id).orElseThrow(Falha::naoEncontrado);
  }

  Escrito escrever(PedidoDeContrato p, UsuarioAtual quem) {
    ParaContrato a = aluno(p.alunoId());
    if (!a.ativo()) throw new Falha(409, "aluno_inativo");
    Cursos.Curso curso =
        cursos.de(a.id()).stream()
            .filter(c -> c.idioma().equals(p.idioma()))
            .findFirst()
            .orElseThrow(Falha::invalido);
    String campanha = p.campanha().strip();
    Falha.exigir(
        anos().contains(p.ano()) && !campanha.isEmpty() && campanha.length() <= MAX_CAMPANHA);
    conferirAno(p);
    ContratoDaEscola daEscola = configuracoes.contrato();
    Modelo modelo =
        modelo(daEscola, curso.colecao())
            .or(() ->
                daEscola.modelos().stream().filter(m -> m.id().equals(p.modeloId())).findFirst())
            .orElseThrow(Falha::invalido);
    PessoaDigitada pessoa = conferirPessoa(a, p.pessoa().limpa());
    String responsavel =
        a.responsaveis().stream()
            .filter(r -> pessoa.responsavelId() != null && r.id() == pessoa.responsavelId())
            .map(Contato::nome)
            .findFirst()
            .orElse("");
    Condicoes condicoes = p.condicoes().com(modelo.condicoes().parcela());
    Falha.exigir(condicoes.desconto() < condicoes.parcela());
    Integer limite = daEscola.descontoMaximo();
    if (limite != null && condicoes.desconto() > limite && !quem.cargo().total())
      throw new Falha(403, "desconto_acima", Map.of("limite", Reais.texto(limite)));
    Empresa empresa = empresa(daEscola.empresa(), configuracoes.instituicao());

    Map<String, String> campos = valores(condicoes);
    campos.put(CamposDoContrato.ALUNO, a.nome());
    campos.put(CamposDoContrato.RESPONSAVEL, responsavel);
    campos.put(
        CamposDoContrato.CURSO,
        maiusculas("Curso de " + curso.idioma()) + " – " + maiusculas(curso.livro()));
    campos.put(CamposDoContrato.ANO, p.ano().toString());
    campos.put(CamposDoContrato.EMPRESA, empresa.razaoSocial);
    campos.put(CamposDoContrato.CIDADE, empresa.cidade);
    ObjectNode dados = json.valueToTree(pessoa);
    dados
        .put("codigo", a.codigo())
        .put("nome", a.nome())
        .put("genero", a.genero())
        .put("nascimento", Datas.texto(a.nascimento()))
        .put("responsavel", responsavel);
    return new Escrito(
        a.id(),
        pessoa.responsavelId(),
        p.tipo(),
        p.ano(),
        curso.idioma(),
        curso.livro(),
        campanha,
        Datas.hoje(),
        json.valueToTree(empresa),
        dados,
        modelo.nome(),
        json.valueToTree(condicoes),
        CamposDoContrato.preencher(daEscola.quadro(), campos),
        CamposDoContrato.preencher(daEscola.texto(), campos),
        quem.nome());
  }

  private void conferirAno(PedidoDeContrato p) {
    contratos
        .valido(p.alunoId(), p.idioma(), p.ano())
        .ifPresent(c -> {
          throw new Falha(
              409, "contrato_repetido", Map.of("numero", c.numero(), "ano", p.ano().toString()));
        });
    LocalDate hoje = Datas.hoje();
    if (p.tipo() == PedidoDeContrato.Tipo.REMATRICULA
        && cursos.periodos().stream()
            .noneMatch(x -> x.ano() == p.ano() && Rematriculas.aberto(x, hoje)))
      throw new Falha(409, "rematricula_fechada", Map.of("ano", p.ano().toString()));
  }

  /** Quem assina precisa ter CPF: o responsável do menor de idade, ou o próprio aluno adulto. */
  private static PessoaDigitada conferirPessoa(ParaContrato a, PessoaDigitada d) {
    Long r = d.responsavelId();
    Falha.exigir(d.valida() && (r == null || a.responsaveis().stream().anyMatch(x -> x.id() == r)));
    if (menor(a) && r == null) throw new Falha(409, "responsavel_obrigatorio");
    Falha.exigir(!(menor(a) ? d.responsavelCpf() : d.cpf()).isEmpty());
    return d;
  }

  private static Empresa empresa(String nome, Instituicao i) {
    Endereco e = i.endereco();
    return new Empresa(
        nome,
        i.razaoSocial().isEmpty() ? i.nomeFantasia() : i.razaoSocial(),
        i.cnpj(),
        Texto.juntar(" ", Texto.juntar(", ", e.logradouro(), e.numero()), e.complemento()),
        e.bairro(),
        Texto.juntar(" - ", e.cidade(), e.uf()));
  }

  private static Map<String, String> valores(Condicoes c) {
    Map<String, String> l = new HashMap<>();
    l.put(CamposDoContrato.CARGA, c.cargaHoraria().toString());
    l.put(CamposDoContrato.MESES, c.meses().toString());
    l.put(CamposDoContrato.HORAS, c.horasSemana().toString());
    l.put(CamposDoContrato.TOTAL, Reais.texto(c.total()));
    l.put(CamposDoContrato.PARCELAS, c.parcelas().toString());
    l.put(CamposDoContrato.PARCELA, Reais.texto(c.parcela()));
    l.put(CamposDoContrato.DESCONTO, Reais.texto(c.desconto()));
    l.put(CamposDoContrato.COM_DESCONTO, Reais.texto(c.comDesconto()));
    l.put(CamposDoContrato.PRIMEIRO, c.primeiroDia().toString());
    l.put(CamposDoContrato.VENCIMENTO, c.dia().toString());
    l.put(CamposDoContrato.MATERIAL, Reais.texto(c.material()));
    return l;
  }

  private static String maiusculas(String t) {
    return t.toUpperCase(Locale.of("pt", "BR"));
  }
}
