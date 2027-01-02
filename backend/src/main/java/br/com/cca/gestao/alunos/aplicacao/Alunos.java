package br.com.cca.gestao.alunos.aplicacao;

import br.com.cca.gestao.alunos.dominio.Aluno;
import br.com.cca.gestao.alunos.dominio.Aluno.Nivelamento;
import br.com.cca.gestao.alunos.dominio.Aluno.Situacao;
import br.com.cca.gestao.alunos.dominio.Parentesco;
import br.com.cca.gestao.alunos.dominio.Responsavel;
import br.com.cca.gestao.alunos.infra.AlunoRepository;
import br.com.cca.gestao.alunos.infra.AutorizacoesDeImagem;
import br.com.cca.gestao.alunos.infra.ResponsavelRepository;
import br.com.cca.gestao.arquivos.aplicacao.Fotos;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.IdiomaResumo;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.LivroResumo;
import br.com.cca.gestao.compartilhado.auditoria.Consultas;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.historico.Movimentos.Movimento;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Endereco;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Cadastro de alunos e os idiomas de cada um. */
@Service
@Transactional
public class Alunos {
  static final String VER = "alunos:ver";

  public record PercursoVisto(String idioma, long livroId, Aluno.SituacaoPercurso situacao) {}

  public record NivelamentoVisto(
      String idioma,
      String data,
      String nivel,
      String resultado,
      String aplicadoPor,
      String observacao) {}

  public record VinculoVisto(
      long responsavelId,
      String nome,
      String telefone,
      String email,
      Parentesco parentesco,
      boolean principal,
      boolean recebeComunicados) {}

  /**
   * @param restrito professor recebe só o necessário: sem CPF, endereço nem observação
   *     administrativa
   * @param imagem última autorização de uso de imagem, valendo ou retirada
   * @param notas {@code null} na lista, que não as mostra
   */
  public record Completo(
      long id,
      String codigo,
      String nome,
      String nascimento,
      String cpf,
      String genero,
      String telefone,
      String email,
      Endereco endereco,
      String entrada,
      String observacao,
      Situacao situacao,
      boolean exigeNivelamento,
      boolean anonimizado,
      boolean restrito,
      List<VinculoVisto> responsaveis,
      List<PercursoVisto> percursos,
      List<NivelamentoVisto> nivelamentos,
      List<TurmasDosAlunos.Passagem> turmas,
      List<FrequenciaDosAlunos.FrequenciaIdioma> frequencia,
      List<NotasDosAlunos.NotasDoLivro> notas,
      List<Movimento> movimentos,
      long foto,
      ImagemDosAlunos.Vista imagem) {
    @Override
    public String toString() {
      return "Completo[" + id + "]";
    }
  }

  public record Teste(
      LocalDate data, String nivel, String resultado, String aplicadoPor, String observacao) {}

  private final AlunoRepository alunos;
  private final ResponsavelRepository responsaveis;
  private final Movimentos movimentos;
  private final Catalogo catalogo;
  private final Consultas consultas;
  private final TurmasDosAlunos turmas;
  private final FrequenciaDosAlunos frequencia;
  private final NotasDosAlunos notas;
  private final Fila fila;
  private final Fotos fotos;
  private final AutorizacoesDeImagem autorizacoes;

  Alunos(
      AlunoRepository alunos,
      ResponsavelRepository responsaveis,
      Movimentos movimentos,
      Catalogo catalogo,
      Consultas consultas,
      TurmasDosAlunos turmas,
      FrequenciaDosAlunos frequencia,
      NotasDosAlunos notas,
      Fila fila,
      Fotos fotos,
      AutorizacoesDeImagem autorizacoes) {
    this.autorizacoes = autorizacoes;
    this.fotos = fotos;
    this.notas = notas;
    this.frequencia = frequencia;
    this.alunos = alunos;
    this.responsaveis = responsaveis;
    this.movimentos = movimentos;
    this.catalogo = catalogo;
    this.consultas = consultas;
    this.turmas = turmas;
    this.fila = fila;
  }

  @Transactional(readOnly = true)
  public List<Completo> listar(UsuarioAtual quem) {
    if (veTodos(quem)) return montar(alunos.findAllByOrderById(), false, false);
    return montar(alunos.findByIdInOrderById(doProfessor(quem)), true, false);
  }

  /** Abrir a ficha deixa rastro. */
  public Completo ver(long id, UsuarioAtual quem) {
    Aluno a = visivel(id, quem);
    consultas.registrar(a.registro());
    return montar(List.of(a), !veTodos(quem), true).getFirst();
  }

  /** Fora do alcance da pessoa é o mesmo que não existir. */
  Aluno visivel(long id, UsuarioAtual quem) {
    if (!veTodos(quem) && !doProfessor(quem).contains(id)) throw Falha.naoEncontrado();
    return alunos.findById(id).orElseThrow(Falha::naoEncontrado);
  }

  /** Para os módulos que mostram algo do aluno em outra tela. */
  @Transactional(readOnly = true)
  public void conferirAlcance(long id, UsuarioAtual quem) {
    visivel(id, quem);
  }

  static boolean veTodos(UsuarioAtual quem) {
    return quem.permissoes().get(VER) == Alcance.TODOS;
  }

  private Set<Long> doProfessor(UsuarioAtual quem) {
    return turmas.doProfessor(quem.colaboradorId());
  }

  public Completo criar(AlunoEnviado enviado, UsuarioAtual quem) {
    fila.entrar();
    AlunoEnviado e = conferir(enviado, null);
    return montar(gravarNovo(e, "CADASTRO", quem));
  }

  /** Só depois de conferido. */
  Aluno gravarNovo(AlunoEnviado e, String movimento, UsuarioAtual quem) {
    String codigo = "CCA%04d".formatted(alunos.proximoNumero());
    Aluno a = alunos.saveAndFlush(new Aluno(codigo, dados(e)));
    anotar(a, movimento, Map.of(), quem);
    return a;
  }

  public Completo alterar(long id, AlunoEnviado enviado, UsuarioAtual quem) {
    fila.entrar();
    Aluno a = travar(id);
    a.mudar(dados(conferir(enviado, a)));
    anotar(a, "ALTERACAO", Map.of(), quem);
    return montar(a);
  }

  public Completo mudarSituacao(long id, Situacao nova, UsuarioAtual quem) {
    fila.entrar();
    Aluno a = travar(id);
    if (nova == a.situacao()) return montar(a);
    a.mudarSituacao(nova);
    if (nova != Situacao.ATIVO) turmas.interromper(id, null, quem);
    String tipo =
        switch (nova) {
          case ATIVO -> "RETORNO";
          case INATIVO -> "INATIVACAO";
          case DESISTENTE -> "DESISTENCIA";
        };
    anotar(a, tipo, Map.of(), quem);
    return montar(a);
  }

  public Completo definirIdioma(
      long id, String nomeIdioma, long livroId, Teste teste, UsuarioAtual quem) {
    fila.entrar();
    Aluno a = travar(id);
    LivroResumo livro = catalogo.livros().get(livroId);
    Falha.exigir(livro != null && livro.disponivel() && livro.idioma().equals(nomeIdioma));
    IdiomaResumo idioma = idioma(nomeIdioma);
    if (a.situacao() != Situacao.ATIVO) throw new Falha(409, "aluno_inativo");
    boolean outroLivro = a.percurso(idioma.id()).filter(p -> p.livroId() == livroId).isEmpty();
    if (outroLivro)
      turmas
          .turmaAtual(id, idioma.id())
          .ifPresent(t -> {
            throw new Falha(409, "aluno_em_turma", Map.of("turma", t));
          });
    a.definirIdioma(idioma.id(), livroId, teste == null ? null : conferir(teste, idioma));
    if (teste != null)
      anotar(a, "NIVELAMENTO", Map.of("idioma", nomeIdioma, "nivel", teste.nivel()), quem);
    anotar(a, "IDIOMA", Map.of("idioma", nomeIdioma, "livro", livro.nome()), quem);
    return montar(a);
  }

  private static Nivelamento conferir(Teste t, IdiomaResumo idioma) {
    Falha.exigir(idioma.niveis().contains(t.nivel()));
    Falha.exigir(!t.data().isAfter(Datas.hoje()));
    Falha.exigir(!t.resultado().isBlank() && !t.aplicadoPor().isBlank());
    return new Nivelamento(
        idioma.id(),
        t.data(),
        t.nivel(),
        t.resultado().strip(),
        t.aplicadoPor().strip(),
        t.observacao().strip());
  }

  public Completo interromperIdioma(long id, String nomeIdioma, UsuarioAtual quem) {
    fila.entrar();
    Aluno a = travar(id);
    long idiomaId = idioma(nomeIdioma).id();
    a.interromperIdioma(idiomaId);
    turmas.interromper(id, idiomaId, quem);
    anotar(a, "IDIOMA_INTERROMPIDO", Map.of("idioma", nomeIdioma), quem);
    return montar(a);
  }

  private IdiomaResumo idioma(String nome) {
    return catalogo.idiomas().stream()
        .filter(i -> i.nome().equals(nome))
        .findFirst()
        .orElseThrow(Falha::invalido);
  }

  private Aluno travar(long id) {
    Aluno a = alunos.travar(id).orElseThrow(Falha::naoEncontrado);
    if (a.anonimizado()) throw new Falha(409, "anonimizado");
    return a;
  }

  private AlunoEnviado conferir(AlunoEnviado enviado, Aluno atual) {
    AlunoEnviado e = comContatosDoCadastro(enviado.limpo());
    List<String> p = e.problemas();
    if (p.equals(List.of("erro_menor"))) throw new Falha(409, "responsavel_obrigatorio");
    Falha.exigir(p.isEmpty() && e.generoAceito());
    Falha.exigir(
        e.responsaveis().isEmpty()
            || e.responsaveis().stream().filter(AlunoEnviado.Vinculo::principal).count() == 1);
    new Repetidos(alunos.chaves())
        .achar(Repetidos.chave(e), atual == null ? null : atual.id())
        .ifPresent(c -> {
          throw new Falha(409, "aluno_repetido", Map.of("codigo", c.codigo(), "nome", c.nome()));
        });
    return e;
  }

  /** Contato de cadastro existente vem do próprio cadastro, não do que a tela mandou. */
  private AlunoEnviado comContatosDoCadastro(AlunoEnviado e) {
    Set<Long> vistos = new HashSet<>();
    return e.comResponsaveis(
        e.responsaveis().stream()
            .map(v -> {
              if (v.responsavelId() == null) return v;
              Falha.exigir(vistos.add(v.responsavelId()));
              Responsavel r = responsaveis.findById(v.responsavelId()).orElseThrow(Falha::invalido);
              if (r.anonimizado()) throw new Falha(409, "anonimizado");
              return v.com(r.id(), r.nome(), r.telefone(), r.email());
            })
            .toList());
  }

  private Aluno.Dados dados(AlunoEnviado e) {
    return new Aluno.Dados(
        e.nome(),
        Datas.obrigatoria(e.nascimento()),
        e.cpf(),
        e.genero(),
        e.telefone(),
        e.email(),
        e.endereco(),
        Datas.obrigatoria(e.entrada()),
        e.observacao(),
        e.responsaveis().stream()
            .map(v ->
                new Aluno.Vinculo(
                    v.responsavelId() != null ? v.responsavelId() : criarResponsavel(v),
                    Parentesco.valueOf(v.parentesco()),
                    v.principal(),
                    v.recebeComunicados()))
            .toList());
  }

  private long criarResponsavel(AlunoEnviado.Vinculo v) {
    return responsaveis
        .saveAndFlush(new Responsavel(v.nome(), v.telefone(), v.email(), Endereco.VAZIO))
        .id();
  }

  private void anotar(Aluno a, String tipo, Map<String, String> dados, UsuarioAtual quem) {
    movimentos.anotar(Movimentos.Ficha.ALUNO, a.id(), tipo, dados, quem.nome());
  }

  /** Quem altera vê a ficha inteira: editar alunos vale para todas as turmas. */
  private Completo montar(Aluno a) {
    alunos.flush();
    return montar(List.of(a), false, true).getFirst();
  }

  private List<Completo> montar(List<Aluno> l, boolean restrito, boolean comNotas) {
    Map<Long, List<Movimento>> historico =
        movimentos.todos(Movimentos.Ficha.ALUNO, l.stream().map(Aluno::id).toList());
    Set<Long> ids =
        l.stream()
            .flatMap(a -> a.dados().responsaveis().stream())
            .map(Aluno.Vinculo::responsavelId)
            .collect(Collectors.toSet());
    Map<Long, Responsavel> contatos =
        responsaveis.findAllById(ids).stream()
            .collect(Collectors.toMap(Responsavel::id, Function.identity()));
    Map<Long, String> idiomas =
        catalogo.idiomas().stream().collect(Collectors.toMap(IdiomaResumo::id, IdiomaResumo::nome));
    Map<Long, List<TurmasDosAlunos.Passagem>> passagens =
        turmas.de(l.stream().map(Aluno::id).toList());
    Map<Long, List<FrequenciaDosAlunos.FrequenciaIdioma>> presencas =
        frequencia.de(l.stream().map(Aluno::id).toList());
    List<Long> todos = l.stream().map(Aluno::id).toList();
    Map<Long, Long> versoes = fotos.versoes(Fotos.Dono.ALUNO, todos);
    Map<Long, ImagemDosAlunos.Vista> imagens = ImagemDosAlunos.vistas(autorizacoes, todos);
    return l.stream()
        .map(a ->
            montar(
                a,
                restrito,
                historico.getOrDefault(a.id(), List.of()),
                passagens.getOrDefault(a.id(), List.of()),
                presencas.getOrDefault(a.id(), List.of()),
                comNotas ? notas.de(a.id()) : null,
                contatos,
                idiomas,
                versoes.getOrDefault(a.id(), 0L),
                imagens.get(a.id())))
        .toList();
  }

  private static Completo montar(
      Aluno a,
      boolean restrito,
      List<Movimento> historico,
      List<TurmasDosAlunos.Passagem> passagens,
      List<FrequenciaDosAlunos.FrequenciaIdioma> presencas,
      List<NotasDosAlunos.NotasDoLivro> notas,
      Map<Long, Responsavel> contatos,
      Map<Long, String> idiomas,
      long foto,
      ImagemDosAlunos.Vista imagem) {
    Aluno.Dados d = a.dados();
    return new Completo(
        a.id(),
        a.codigo(),
        d.nome(),
        Datas.texto(d.nascimento()),
        restrito ? "" : d.cpf(),
        d.genero(),
        d.telefone(),
        d.email(),
        restrito ? Endereco.VAZIO : d.endereco(),
        Datas.texto(d.entrada()),
        restrito ? "" : d.observacao(),
        a.situacao(),
        a.exigeNivelamento(),
        a.anonimizado(),
        restrito,
        d.responsaveis().stream()
            .map(v -> {
              Responsavel r = Objects.requireNonNull(contatos.get(v.responsavelId()));
              return new VinculoVisto(
                  r.id(),
                  r.nome(),
                  r.telefone(),
                  r.email(),
                  v.parentesco(),
                  v.principal(),
                  v.recebeComunicados());
            })
            .toList(),
        a.percursos().stream()
            .map(p -> new PercursoVisto(idiomas.get(p.idiomaId()), p.livroId(), p.situacao()))
            .toList(),
        a.nivelamentos().stream()
            .map(n ->
                new NivelamentoVisto(
                    idiomas.get(n.idiomaId()),
                    n.data().toString(),
                    n.nivel(),
                    n.resultado(),
                    n.aplicadoPor(),
                    n.observacao()))
            .toList(),
        passagens,
        presencas,
        notas,
        historico,
        foto,
        imagem);
  }
}
