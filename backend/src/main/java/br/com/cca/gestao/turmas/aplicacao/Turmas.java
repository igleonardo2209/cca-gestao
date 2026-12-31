package br.com.cca.gestao.turmas.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.anoletivo.aplicacao.AnosLetivos;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.LivroResumo;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.auditoria.CampoAuditado;
import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Contatos;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Horario;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.equipe.aplicacao.Professor;
import br.com.cca.gestao.turmas.dominio.Emoji;
import br.com.cca.gestao.turmas.dominio.Turma;
import br.com.cca.gestao.turmas.dominio.Vinculo;
import br.com.cca.gestao.turmas.infra.SubstituicaoRepository;
import br.com.cca.gestao.turmas.infra.TurmaRepository;
import br.com.cca.gestao.turmas.infra.VinculoRepository;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Cadastro das turmas. */
@Service
@Transactional
public class Turmas {
  /** O que a tela envia. */
  public record Enviada(
      String nome,
      String emoji,
      String idioma,
      long livroId,
      long professorId,
      int ano,
      int capacidade,
      List<Horario> horarios,
      boolean autorizar) {}

  private final TurmaRepository turmas;
  private final VinculoRepository vinculos;
  private final SubstituicaoRepository substituicoes;
  private final LeituraDeTurmas leitura;
  private final Conflitos conflitos;
  private final CadastroDeAlunos alunos;
  private final Catalogo catalogo;
  private final Equipe equipe;
  private final AnosLetivos anos;
  private final Movimentos movimentos;
  private final Auditoria auditoria;
  private final Fila fila;
  private final Avisos avisos;

  Turmas(
      TurmaRepository turmas,
      VinculoRepository vinculos,
      SubstituicaoRepository substituicoes,
      LeituraDeTurmas leitura,
      Conflitos conflitos,
      CadastroDeAlunos alunos,
      Catalogo catalogo,
      Equipe equipe,
      AnosLetivos anos,
      Movimentos movimentos,
      Auditoria auditoria,
      Fila fila,
      Avisos avisos) {
    this.avisos = avisos;
    this.turmas = turmas;
    this.vinculos = vinculos;
    this.substituicoes = substituicoes;
    this.leitura = leitura;
    this.conflitos = conflitos;
    this.alunos = alunos;
    this.catalogo = catalogo;
    this.equipe = equipe;
    this.anos = anos;
    this.movimentos = movimentos;
    this.auditoria = auditoria;
    this.fila = fila;
  }

  public LeituraDeTurmas.Completa criar(Enviada e, UsuarioAtual quem) {
    fila.entrar();
    LivroResumo livro = livro(e);
    Professor professor = equipe.professor(e.professorId).orElseThrow(Falha::invalido);
    Turma.Dados d = conferir(e, livro, professor, null);
    List<Conflito> l = conflitos.doProfessor(professor, d.horarios(), null, null);
    Conflitos.resolver(l, e.autorizar, quem);
    // Turma nunca é apagada: a contagem serve de número.
    Turma t =
        turmas.saveAndFlush(
            new Turma(
                "T%03d".formatted(turmas.count() + 1),
                d,
                catalogo.avaliacaoEmUso(livro.id()).orElse(null),
                Datas.hoje()));
    anotar(t, "CADASTRO", Map.of(), quem);
    avisarTitular(t, quem);
    conflitos.registrar(l, t.id(), quem);
    return leitura.montar(t);
  }

  public LeituraDeTurmas.Completa alterar(long id, Enviada e, UsuarioAtual quem) {
    fila.entrar();
    Turma t = paraMudar(id, quem);
    LivroResumo livro = livro(e);
    Professor professor = equipe.professor(e.professorId).orElseThrow(Falha::invalido);
    Turma.Dados d = conferir(e, livro, professor, t);
    Turma.Dados antes = t.dados();
    boolean trocouLivro = antes.livroId() != d.livroId();
    boolean trocouTitular = antes.professorId() != d.professorId();
    boolean mudouHorario = !antes.horarios().equals(d.horarios());
    if (trocouLivro && !vinculos.findByTurmaIdOrderById(id).isEmpty())
      throw new Falha(409, "turma_com_alunos");
    List<Conflito> l = novosConflitos(t, d, professor);
    Conflitos.resolver(l, e.autorizar, quem);

    Map<Long, String> nomes = leitura.nomesDaEquipe();
    List<CampoAuditado> campos = new ArrayList<>();
    if (trocouTitular) {
      String de = nomes.get(antes.professorId());
      anotar(t, "TITULAR", Map.of("de", de, "para", professor.nome()), quem);
      campos.add(new CampoAuditado("professor", de, professor.nome(), null));
      // Quem virou titular não substitui a si mesmo.
      LocalDate hoje = Datas.hoje();
      substituicoes.deleteAll(
          substituicoes.findByTurmaIdOrderByInicioDescIdDesc(id).stream()
              .filter(s -> s.substitutoId() == professor.id() && !s.fim().isBefore(hoje))
              .toList());
    }
    if (trocouLivro)
      campos.add(
          new CampoAuditado(
              "livro", catalogo.livros().get(antes.livroId()).nome(), livro.nome(), null));
    if (mudouHorario) anotar(t, "HORARIO", Map.of(), quem);
    if (!trocouTitular && !mudouHorario) anotar(t, "ALTERACAO", Map.of(), quem);
    t.mudar(d, catalogo.avaliacaoEmUso(livro.id()).orElse(null));
    turmas.flush();
    if (trocouTitular) {
      avisarTitular(t, quem);
      avisos.aEquipe(
          List.of(antes.professorId()),
          new Aviso(
              Aviso.Tipo.REGISTRO,
              "TITULAR_SAIU",
              Map.of("turma", d.nome(), "professor", professor.nome()),
              null),
          quem);
    }
    if (mudouHorario)
      avisos.aEquipe(
          quemDaAula(t),
          new Aviso(Aviso.Tipo.HORARIO, "HORARIO", Map.of("turma", d.nome()), "/horarios"),
          quem);
    if (!campos.isEmpty()) auditoria.registrar(Auditoria.Acao.ALTEROU, t.registro(), campos);
    conflitos.registrar(l, id, quem);
    return leitura.montar(t);
  }

  private void avisarTitular(Turma t, UsuarioAtual quem) {
    avisos.aEquipe(
        List.of(t.atual().professorId()),
        new Aviso(
            Aviso.Tipo.REGISTRO, "TITULAR_ENTROU", Map.of("turma", t.nome()), "/turmas/" + t.id()),
        quem);
  }

  /** O titular e quem substitui agora ou ainda vai substituir. */
  private Set<Long> quemDaAula(Turma t) {
    LocalDate hoje = Datas.hoje();
    Set<Long> l = new java.util.HashSet<>(Set.of(t.atual().professorId()));
    substituicoes.findByTurmaIdOrderByInicioDescIdDesc(t.id()).stream()
        .filter(s -> !s.fim().isBefore(hoje))
        .forEach(s -> l.add(s.substitutoId()));
    return l;
  }

  /** Quem chama confere se a pessoa pode mudar a meta desta turma. */
  public void mudarMeta(long id, Integer paginas, UsuarioAtual quem) {
    fila.entrar();
    Turma t = paraMudar(id, quem);
    if (java.util.Objects.equals(paginas, t.metaPaginas())) return;
    t.mudarMeta(paginas);
    turmas.flush();
    if (paginas == null) anotar(t, "META_REMOVIDA", Map.of(), quem);
    else anotar(t, "META", Map.of("n", paginas.toString()), quem);
  }

  /** Com alunos, a turma só termina pelo fechamento do último livro. */
  public LeituraDeTurmas.Completa encerrar(long id, UsuarioAtual quem) {
    fila.entrar();
    Turma t = paraMudar(id, quem);
    if (vinculos.findByTurmaIdOrderById(id).stream().anyMatch(Vinculo::ativo))
      throw new Falha(409, "turma_tem_alunos");
    t.encerrar();
    turmas.flush();
    anotar(t, "ENCERRAMENTO", Map.of(), quem);
    return leitura.montar(t);
  }

  Turma paraMudar(long id, UsuarioAtual quem) {
    Turma t = leitura.visivel(id, quem);
    if (!t.ativa()) throw new Falha(409, "turma_encerrada");
    return t;
  }

  /** Só confere o que mudou: uma exceção já autorizada não volta a cada edição. */
  private List<Conflito> novosConflitos(Turma t, Turma.Dados d, Professor professor) {
    Turma.Dados antes = t.dados();
    boolean horario = !antes.horarios().equals(d.horarios());
    List<Conflito> l = new ArrayList<>();
    if (horario || antes.professorId() != d.professorId())
      l.addAll(conflitos.doProfessor(professor, d.horarios(), t.id(), null));
    List<Long> dentro =
        vinculos.findByTurmaIdOrderById(t.id()).stream()
            .filter(Vinculo::ativo)
            .map(Vinculo::alunoId)
            .toList();
    if (horario) {
      Map<Long, AlunoResumo> pessoas = alunos.achar(dentro);
      for (long a : dentro)
        l.addAll(conflitos.doAluno(a, pessoas.get(a).nome(), d.horarios(), Set.of(t.id())));
    }
    if (antes.capacidade() != d.capacidade() && dentro.size() > d.capacidade())
      l.add(Conflitos.lotada(d.nome(), d.capacidade()));
    return l;
  }

  private LivroResumo livro(Enviada e) {
    LivroResumo l = catalogo.livros().get(e.livroId);
    Falha.exigir(l != null && l.idioma().equals(e.idioma));
    return l;
  }

  private Turma.Dados conferir(Enviada e, LivroResumo livro, Professor professor, Turma atual) {
    Turma.Dados antes = atual == null ? null : atual.dados();
    Turma.Dados d =
        new Turma.Dados(
            Contatos.nome(e.nome),
            e.emoji.strip(),
            livro.idiomaId(),
            livro.id(),
            professor.id(),
            e.ano,
            e.capacidade,
            e.horarios);
    Falha.exigir(!d.nome().isEmpty() && Emoji.valido(d.emoji()));
    Falha.exigir(livro.disponivel() || (antes != null && antes.livroId() == livro.id()));
    Falha.exigir(professor.ativo());
    Falha.exigir(
        (antes != null && antes.ano() == d.ano())
            || (d.ano() >= Datas.hoje().getYear() && anos.existe(d.ano())));
    Falha.exigir(d.capacidade() >= 1 && d.capacidade() <= 100);
    Falha.exigir(!d.horarios().isEmpty() && d.horarios().stream().allMatch(Horario::emOrdem));
    if (!professor.idiomas().contains(livro.idioma())) throw new Falha(409, "professor_idioma");
    if (Horario.algumSobreposto(d.horarios())) throw new Falha(409, "horarios_sobrepostos");
    var outras =
        turmas.findBySituacaoOrderById(Turma.Situacao.ATIVA).stream()
            .filter(t -> t != atual)
            .toList();
    if (outras.stream().anyMatch(t -> t.nome().equalsIgnoreCase(d.nome())))
      throw new Falha(409, "turma_repetida");
    if (!d.emoji().isEmpty())
      outras.stream()
          .filter(t -> Emoji.mesmo(t.dados().emoji(), d.emoji()))
          .findFirst()
          .ifPresent(
              t -> {
                throw new Falha(409, "emoji_repetido", Map.of("turma", t.nome()));
              });
    return d;
  }

  private void anotar(Turma t, String tipo, Map<String, String> dados, UsuarioAtual quem) {
    movimentos.anotar(Movimentos.Ficha.TURMA, t.id(), tipo, dados, quem.nome());
  }
}
