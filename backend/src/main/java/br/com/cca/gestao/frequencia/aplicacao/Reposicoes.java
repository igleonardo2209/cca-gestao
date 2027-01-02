package br.com.cca.gestao.frequencia.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.arquivos.aplicacao.Fotos;
import br.com.cca.gestao.calendario.aplicacao.Agenda;
import br.com.cca.gestao.calendario.aplicacao.Agendas;
import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Horario;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.equipe.aplicacao.Pessoa;
import br.com.cca.gestao.equipe.aplicacao.Professor;
import br.com.cca.gestao.frequencia.dominio.Reposicao;
import br.com.cca.gestao.frequencia.dominio.Reposicao.Encontro;
import br.com.cca.gestao.frequencia.dominio.Reposicao.Situacao;
import br.com.cca.gestao.frequencia.infra.Contagens;
import br.com.cca.gestao.frequencia.infra.ReposicaoRepository;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reposição de faltas justificadas: aula com um professor, em dia e hora marcados. */
@Service
@Transactional
public class Reposicoes {
  /**
   * @param perdeu o que foi ensinado na aula, para quem vai repor
   */
  public record FaltaVista(
      long alunoId,
      long foto,
      String aluno,
      long turmaId,
      String turma,
      String idioma,
      LocalDate dataFalta,
      String perdeu) {}

  public record Vista(
      long id,
      @JsonUnwrapped FaltaVista falta,
      long professorId,
      String professor,
      LocalDate data,
      String inicio,
      String fim,
      Situacao situacao,
      String feito,
      boolean podeMudar,
      boolean podeConfirmar) {}

  public record Escolha(long id, String nome, List<String> idiomas) {}

  /**
   * @param professores quem pode dar a reposição; o professor só marca para si
   */
  public record Painel(
      boolean podeMarcar,
      List<Escolha> professores,
      List<FaltaVista> faltas,
      List<Vista> marcadas,
      List<Vista> passadas) {}

  private static final String VER = "frequencia:ver";
  private static final String MARCAR = "reposicoes:marcar";

  private final ReposicaoRepository reposicoes;
  private final Contagens contagens;
  private final TurmasEmAula turmas;
  private final CadastroDeAlunos alunos;
  private final Equipe equipe;
  private final Agendas agendas;
  private final Fila fila;
  private final Avisos avisos;
  private final Fotos fotos;

  Reposicoes(
      ReposicaoRepository reposicoes,
      Contagens contagens,
      TurmasEmAula turmas,
      CadastroDeAlunos alunos,
      Equipe equipe,
      Agendas agendas,
      Fila fila,
      Avisos avisos,
      Fotos fotos) {
    this.fotos = fotos;
    this.avisos = avisos;
    this.agendas = agendas;
    this.reposicoes = reposicoes;
    this.contagens = contagens;
    this.turmas = turmas;
    this.alunos = alunos;
    this.equipe = equipe;
    this.fila = fila;
  }

  @Transactional(readOnly = true)
  public Painel painel(Long alunoId, UsuarioAtual quem) {
    Set<Long> visiveis = visiveis(quem);
    List<Vista> l =
        vistas(
            reposicoes.findAllByOrderByDataAscInicioAscIdAsc().stream()
                .filter(r -> alunoId == null || r.falta().alunoId() == alunoId)
                .filter(r -> ehDele(r, quem) || visiveis.contains(r.falta().turmaId()))
                .toList(),
            quem);
    return new Painel(
        quem.pode(MARCAR),
        professores(quem).stream().map(p -> new Escolha(p.id(), p.nome(), p.idiomas())).toList(),
        faltasARepor(quem).stream().filter(f -> alunoId == null || f.alunoId == alunoId).toList(),
        l.stream().filter(r -> r.situacao == Situacao.MARCADA).toList(),
        l.reversed().stream().filter(r -> r.situacao != Situacao.MARCADA).toList());
  }

  /** As marcadas com o professor, para a página inicial dele. */
  @Transactional(readOnly = true)
  public List<Vista> comProfessor(UsuarioAtual quem) {
    return vistas(
        reposicoes.findAllByOrderByDataAscInicioAscIdAsc().stream()
            .filter(r -> r.situacao() == Situacao.MARCADA && ehDele(r, quem))
            .toList(),
        quem);
  }

  public void marcar(Reposicao.Falta f, Encontro e, UsuarioAtual quem) {
    fila.entrar();
    if (faltasARepor(quem).stream()
        .noneMatch(x ->
            x.alunoId == f.alunoId()
                && x.turmaId == f.turmaId()
                && x.dataFalta.equals(f.dataFalta()))) throw new Falha(409, "reposicao_sem_falta");
    conferir(f, e, null, quem);
    avisarProfessor(reposicoes.saveAndFlush(new Reposicao(f, e, quem.nome())), quem);
  }

  public void remarcar(long id, Encontro e, UsuarioAtual quem) {
    Reposicao r = paraMudar(id, quem);
    conferir(r.falta(), e, r, quem);
    r.remarcar(e);
    reposicoes.flush();
    avisarProfessor(r, quem);
  }

  public void cancelar(long id, UsuarioAtual quem) {
    Reposicao r = paraMudar(id, quem);
    reposicoes.delete(r);
    reposicoes.flush();
    avisos.retirar(chave(r));
  }

  public void confirmar(long id, boolean veio, String feito, UsuarioAtual quem) {
    fila.entrar();
    Reposicao r = achar(id, quem);
    if (!confirma(r, quem)) throw new Falha(403, "sem_permissao");
    if (r.encontro().data().isAfter(Datas.hoje())) throw new Falha(409, "reposicao_futura");
    // Corrigir um "não veio" depois de marcar outra deixaria a mesma falta reposta duas vezes.
    if (veio
        && reposicoes.findByTurmaIdAndDataFalta(r.falta().turmaId(), r.falta().dataFalta()).stream()
            .anyMatch(
                x -> x != r && x.falta().equals(r.falta()) && x.situacao() != Situacao.FALTOU))
      throw new Falha(409, "reposicao_repetida");
    r.confirmar(veio, feito.strip());
    reposicoes.flush();
    avisos.retirar(chave(r));
  }

  private static String chave(Reposicao r) {
    return "reposicao:" + r.id();
  }

  /** O aviso anterior sai: remarcada, vale só o novo dia, e o professor pode ser outro. */
  private void avisarProfessor(Reposicao r, UsuarioAtual quem) {
    avisos.retirar(chave(r));
    long aluno = r.falta().alunoId();
    avisos.aEquipe(
        List.of(r.encontro().professorId()),
        new Aviso(
            Aviso.Tipo.HORARIO,
            "REPOSICAO",
            Map.of(
                "aluno", alunos.achar(List.of(aluno)).get(aluno).nome(),
                "data", r.encontro().data().toString(),
                "hora", r.encontro().inicio()),
            "/frequencia/reposicoes",
            chave(r)),
        quem);
  }

  /**
   * A falta deixa de existir ou perde a justificativa. Reposição já feita impede: primeiro se
   * corrige a reposição. As outras saem junto. Quem chama já está na {@link Fila}.
   */
  void soltar(long turmaId, LocalDate data, Collection<Long> alunos) {
    List<Reposicao> suas =
        reposicoes.findByTurmaIdAndDataFalta(turmaId, data).stream()
            .filter(r -> alunos.contains(r.falta().alunoId()))
            .toList();
    if (suas.stream().anyMatch(r -> r.situacao() == Situacao.FEITA))
      throw new Falha(409, "falta_reposta");
    suas.forEach(r -> avisos.retirar(chave(r)));
    reposicoes.deleteAll(suas);
    reposicoes.flush();
  }

  private Set<Long> visiveis(UsuarioAtual quem) {
    return turmas.visiveis(VER, quem).stream().map(TurmaEmAula::id).collect(Collectors.toSet());
  }

  private Reposicao achar(long id, UsuarioAtual quem) {
    return reposicoes
        .findById(id)
        .filter(r -> ehDele(r, quem) || visiveis(quem).contains(r.falta().turmaId()))
        .orElseThrow(Falha::naoEncontrado);
  }

  private Reposicao paraMudar(long id, UsuarioAtual quem) {
    fila.entrar();
    Reposicao r = achar(id, quem);
    if (!visiveis(quem).contains(r.falta().turmaId())) throw new Falha(403, "sem_permissao");
    if (r.situacao() != Situacao.MARCADA) throw new Falha(409, "reposicao_confirmada");
    return r;
  }

  private static boolean ehDele(Reposicao r, UsuarioAtual quem) {
    return r.encontro().professorId() == quem.colaboradorId();
  }

  private static boolean confirma(Reposicao r, UsuarioAtual quem) {
    return ehDele(r, quem) || quem.pode("chamada:aprovar");
  }

  /** A escola toda ou, para o professor, só ele mesmo. */
  private List<Professor> professores(UsuarioAtual quem) {
    Alcance a = quem.permissoes().get(MARCAR);
    if (a == null) return List.of();
    return equipe.professoresAtivos().stream()
        .filter(p -> a == Alcance.TODOS || p.id() == quem.colaboradorId())
        .toList();
  }

  /** Do ano ou do livro atual, de quem segue estudando o idioma. */
  private List<FaltaVista> faltasARepor(UsuarioAtual quem) {
    LocalDate ano = LocalDate.of(Datas.hoje().getYear(), 1, 1);
    List<TurmaEmAula> todas = turmas.todas();
    Map<Long, TurmaEmAula> porId =
        todas.stream().collect(Collectors.toMap(TurmaEmAula::id, Function.identity()));
    List<Contagens.FaltaJustificada> l =
        contagens.aRepor(visiveis(quem)).stream()
            .filter(
                f -> !f.data().isBefore(ano) || f.ciclo() == porId.get(f.turmaId()).livro().ciclo())
            .filter(f ->
                todas.stream()
                    .anyMatch(t ->
                        t.idiomaId() == porId.get(f.turmaId()).idiomaId()
                            && t.temAgora(f.alunoId())))
            .toList();
    Map<Long, AlunoResumo> pessoas =
        alunos.achar(l.stream().map(Contagens.FaltaJustificada::alunoId).distinct().toList());
    Map<Long, Long> versoes = fotos.versoes(Fotos.Dono.ALUNO, pessoas.keySet());
    return l.stream()
        .map(f -> {
          TurmaEmAula t = porId.get(f.turmaId());
          return new FaltaVista(
              f.alunoId(),
              versoes.getOrDefault(f.alunoId(), 0L),
              pessoas.get(f.alunoId()).nome(),
              t.id(),
              t.nome(),
              t.idioma(),
              f.data(),
              f.conteudo());
        })
        .sorted(
            java.util.Comparator.comparing(FaltaVista::dataFalta)
                .reversed()
                .thenComparing(FaltaVista::aluno))
        .toList();
  }

  private List<Vista> vistas(List<Reposicao> l, UsuarioAtual quem) {
    if (l.isEmpty()) return List.of();
    Map<Long, TurmaEmAula> porId =
        turmas.todas().stream().collect(Collectors.toMap(TurmaEmAula::id, Function.identity()));
    Map<Long, AlunoResumo> pessoas =
        alunos.achar(l.stream().map(r -> r.falta().alunoId()).distinct().toList());
    Map<Long, Long> versoes = fotos.versoes(Fotos.Dono.ALUNO, pessoas.keySet());
    Map<Long, String> nomes =
        equipe.todas().stream().collect(Collectors.toMap(Pessoa::id, Pessoa::nome));
    Map<Long, String> perdidos = contagens.conteudoPerdido();
    Set<Long> visiveis = visiveis(quem);
    LocalDate hoje = Datas.hoje();
    return l.stream()
        .map(r -> {
          TurmaEmAula t = porId.get(r.falta().turmaId());
          Encontro e = r.encontro();
          return new Vista(
              r.id(),
              new FaltaVista(
                  r.falta().alunoId(),
                  versoes.getOrDefault(r.falta().alunoId(), 0L),
                  pessoas.get(r.falta().alunoId()).nome(),
                  t.id(),
                  t.nome(),
                  t.idioma(),
                  r.falta().dataFalta(),
                  perdidos.getOrDefault(r.id(), "")),
              e.professorId(),
              nomes.get(e.professorId()),
              e.data(),
              e.inicio(),
              e.fim(),
              r.situacao(),
              r.feito(),
              quem.pode(MARCAR) && r.situacao() == Situacao.MARCADA && visiveis.contains(t.id()),
              confirma(r, quem) && !e.data().isAfter(hoje));
        })
        .toList();
  }

  /** Ninguém pode estar em dois lugares. Vários alunos podem repor juntos, no mesmo horário. */
  private void conferir(Reposicao.Falta f, Encontro e, Reposicao atual, UsuarioAtual quem) {
    LocalDate dia = e.data();
    Falha.exigir(
        !dia.isBefore(f.dataFalta())
            && !dia.isAfter(Datas.hoje().plusDays(365))
            && e.inicio().compareTo(e.fim()) < 0);
    List<TurmaEmAula> todas = turmas.todas();
    String idioma =
        todas.stream().filter(t -> t.id() == f.turmaId()).findFirst().orElseThrow().idioma();
    // Ao remarcar, quem já ia dar a aula pode continuar, mesmo fora do alcance de quem remarca.
    Falha.exigir(
        (atual != null && atual.encontro().professorId() == e.professorId())
            || professores(quem).stream()
                .anyMatch(p -> p.id() == e.professorId() && p.idiomas().contains(idioma)));
    Agenda agenda = agendas.entre(dia, dia);
    List<TurmaEmAula> noDia =
        todas.stream()
            .filter(t -> t.ativa() && !agenda.semAula(t.id(), dia))
            .filter(t -> t.aulasEm(dia).stream().anyMatch(h -> cruza(e, h)))
            .toList();
    List<Reposicao> outras =
        reposicoes.findByDataAndSituacaoNot(dia, Situacao.FALTOU).stream()
            .filter(r -> r != atual && cruza(e, r.encontro()))
            .toList();
    Stream<Encontro> doProfessor =
        outras.stream().map(Reposicao::encontro).filter(x -> x.professorId() == e.professorId());
    if (noDia.stream().anyMatch(t -> t.quemDa(dia) == e.professorId())
        || doProfessor.anyMatch(x -> !x.inicio().equals(e.inicio()) || !x.fim().equals(e.fim())))
      throw new Falha(409, "reposicao_professor_ocupado");
    if (equipe.professor(e.professorId()).orElseThrow(Falha::invalido).ausencias().stream()
        .anyMatch(
            a -> !a.tipo().equals("ATRASO") && !a.inicio().isAfter(dia) && !a.fim().isBefore(dia)))
      throw new Falha(409, "reposicao_professor_ausente");
    if (noDia.stream().anyMatch(t -> t.temAgora(f.alunoId()))
        || outras.stream().anyMatch(r -> r.falta().alunoId() == f.alunoId()))
      throw new Falha(409, "reposicao_aluno_ocupado");
  }

  private static boolean cruza(Encontro e, Horario h) {
    return h.inicio().compareTo(e.fim()) < 0 && e.inicio().compareTo(h.fim()) < 0;
  }

  private static boolean cruza(Encontro e, Encontro o) {
    return o.inicio().compareTo(e.fim()) < 0 && e.inicio().compareTo(o.fim()) < 0;
  }
}
