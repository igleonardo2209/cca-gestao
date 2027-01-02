package br.com.cca.gestao.clube.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.Alunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.champions.aplicacao.ValoresDosPontos;
import br.com.cca.gestao.champions.aplicacao.ValoresDosPontos.Origem;
import br.com.cca.gestao.clube.dominio.Encontro;
import br.com.cca.gestao.clube.dominio.PresencaNoClube;
import br.com.cca.gestao.clube.infra.EncontroRepository;
import br.com.cca.gestao.clube.infra.PresencaNoClubeRepository;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.equipe.aplicacao.Pessoa;
import br.com.cca.gestao.equipe.aplicacao.Professor;
import br.com.cca.gestao.frequencia.aplicacao.EncontrosDoProfessor;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.text.Collator;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Como os encontros aparecem nas telas, e quem alcança quais. */
@Service
@Transactional(readOnly = true)
public class LeituraDoClube implements EncontrosDoProfessor {
  static final String VER = "clube:ver";
  static final String MARCAR = "clube:marcar";

  /**
   * @param registrado alguém já foi marcado
   * @param podeRegistrar só no dia ou depois
   */
  public record Visto(
      long id,
      LocalDate data,
      String inicio,
      String fim,
      String tema,
      String idioma,
      long professorId,
      String professor,
      boolean registrado,
      int presentes,
      boolean podeMudar,
      boolean podeRegistrar) {}

  /**
   * @param pendente já terminou e ninguém marcou a presença
   */
  public record DoProfessor(@JsonUnwrapped Visto encontro, boolean agora, boolean pendente)
      implements EncontrosDoProfessor.DoDia {}

  public record QuemPodeDar(long id, String nome, List<String> idiomas) {}

  /**
   * @param professores quem pode dar o encontro; o professor só marca os dele
   * @param passados de hoje para trás
   */
  public record Painel(
      boolean podeMarcar,
      List<QuemPodeDar> professores,
      List<Visto> proximos,
      List<Visto> passados) {}

  /** Só nome e turma: o professor do dia vê aqui alunos que não são dele. */
  public record AlunoDoClube(long id, String nome, long turmaId, String turma, String emoji) {}

  public record Presente(@JsonUnwrapped AlunoDoClube aluno, boolean venceu) {}

  /**
   * @param alunos todos os que podem ser marcados
   * @param semAlunos turmas ainda sem aluno cadastrado
   */
  public record Folha(
      Visto encontro,
      List<AlunoDoClube> alunos,
      List<Presente> presentes,
      long semAlunos,
      Encontro.Pontos pontos) {}

  public record Ida(long id, LocalDate data, String tema, String turma, boolean venceu) {}

  private final EncontroRepository encontros;
  private final PresencaNoClubeRepository presencas;
  private final TurmasEmAula turmas;
  private final CadastroDeAlunos cadastro;
  private final Alunos alunos;
  private final Equipe equipe;
  private final Catalogo catalogo;
  private final ValoresDosPontos valores;

  LeituraDoClube(
      EncontroRepository encontros,
      PresencaNoClubeRepository presencas,
      TurmasEmAula turmas,
      CadastroDeAlunos cadastro,
      Alunos alunos,
      Equipe equipe,
      Catalogo catalogo,
      ValoresDosPontos valores) {
    this.encontros = encontros;
    this.presencas = presencas;
    this.turmas = turmas;
    this.cadastro = cadastro;
    this.alunos = alunos;
    this.equipe = equipe;
    this.catalogo = catalogo;
    this.valores = valores;
  }

  /** Com alcance só das próprias turmas, a pessoa vê e marca os encontros que ela dá. */
  static boolean alcanca(String permissao, long professorId, UsuarioAtual quem) {
    Alcance a = quem.permissoes().get(permissao);
    return a == Alcance.TODOS || (a != null && professorId == quem.colaboradorId());
  }

  /** Fora do alcance da pessoa é o mesmo que não existir. */
  Encontro achar(long id, String permissao, UsuarioAtual quem) {
    return encontros
        .findById(id)
        .filter(e -> alcanca(permissao, e.dados().professorId(), quem))
        .orElseThrow(Falha::naoEncontrado);
  }

  Map<Long, String> idiomas() {
    return catalogo.idiomas().stream()
        .collect(Collectors.toMap(Catalogo.IdiomaResumo::id, Catalogo.IdiomaResumo::nome));
  }

  private static Comparator<String> alfabetica() {
    return Collator.getInstance(Locale.of("pt", "BR"))::compare;
  }

  private List<Visto> vistos(List<Encontro> l, UsuarioAtual quem) {
    if (l.isEmpty()) return List.of();
    Map<Long, String> idiomas = idiomas();
    Map<Long, String> nomes =
        equipe.todas().stream().collect(Collectors.toMap(Pessoa::id, Pessoa::nome));
    Map<Long, Integer> presentes =
        presencas.contar().stream()
            .collect(
                Collectors.toMap(
                    PresencaNoClubeRepository.Contagem::getEncontro,
                    PresencaNoClubeRepository.Contagem::getPresentes));
    LocalDate hoje = Datas.hoje();
    return l.stream()
        .map(e -> {
          var d = e.dados();
          boolean podeMudar = alcanca(MARCAR, d.professorId(), quem);
          return new Visto(
              e.id(),
              d.data(),
              d.inicio(),
              d.fim(),
              d.tema(),
              idiomas.get(d.idiomaId()),
              d.professorId(),
              nomes.get(d.professorId()),
              e.registrado(),
              presentes.getOrDefault(e.id(), 0),
              podeMudar,
              podeMudar && !d.data().isAfter(hoje));
        })
        .toList();
  }

  public Painel painel(UsuarioAtual quem) {
    LocalDate hoje = Datas.hoje();
    List<Visto> l =
        vistos(
            quem.permissoes().get(VER) == Alcance.TODOS
                ? encontros.findAllByOrderByDataAscInicioAscIdAsc()
                : encontros.findByProfessorIdOrderByDataAscInicioAscIdAsc(quem.colaboradorId()),
            quem);
    List<Visto> passados =
        new ArrayList<>(l.stream().filter(e -> !e.data().isAfter(hoje)).toList());
    Collections.reverse(passados);
    return new Painel(
        quem.pode(MARCAR),
        equipe.professoresAtivos().stream()
            .filter(p -> alcanca(MARCAR, p.id(), quem))
            .sorted(Comparator.comparing(Professor::nome, alfabetica()))
            .map(p -> new QuemPodeDar(p.id(), p.nome(), p.idiomas()))
            .toList(),
        l.stream().filter(e -> e.data().isAfter(hoje)).toList(),
        passados);
  }

  public Folha folha(long id, UsuarioAtual quem) {
    var e = achar(id, VER, quem);
    List<TurmaEmAula> todas = turmas.todas();
    List<PresencaNoClube> marcadas = presencas.findByEncontroIdOrderById(id);
    Map<Long, AlunoDoClube> podem = podem(e, marcadas, todas);
    return new Folha(
        vistos(List.of(e), quem).getFirst(),
        podem.values().stream()
            .sorted(
                Comparator.comparing(AlunoDoClube::nome, alfabetica())
                    .thenComparing(AlunoDoClube::id))
            .toList(),
        marcadas.stream().map(p -> new Presente(podem.get(p.alunoId()), p.venceu())).toList(),
        todas.stream()
            .filter(t -> t.ativa() && t.passagens().stream().allMatch(p -> p.fim() != null))
            .count(),
        e.pontos() == null ? valores() : e.pontos());
  }

  Encontro.Pontos valores() {
    return new Encontro.Pontos(valores.de(Origem.PRESENCA), valores.de(Origem.VENCEDOR));
  }

  /** Para que turma o aluno pontuaria; {@code null} se ele não pode ser marcado. */
  Long turmaDe(Encontro e, long alunoId) {
    return lugares(e, List.of(), turmas.todas()).get(alunoId);
  }

  /** Quem já está no encontro fica na turma em que foi marcado. */
  private static Map<Long, Long> lugares(
      Encontro e, List<PresencaNoClube> marcadas, List<TurmaEmAula> todas) {
    Map<Long, Long> l = new LinkedHashMap<>();
    marcadas.forEach(p -> l.put(p.alunoId(), p.turmaId()));
    // Quem estuda dois idiomas pontua para a turma do idioma do encontro.
    for (boolean doIdioma : new boolean[] {true, false})
      todas.stream()
          .filter(t -> t.ativa() && (t.idiomaId() == e.dados().idiomaId()) == doIdioma)
          .forEach(t ->
              t.passagens().stream()
                  .filter(p -> p.fim() == null)
                  .forEach(p -> l.putIfAbsent(p.alunoId(), t.id())));
    return l;
  }

  private Map<Long, AlunoDoClube> podem(
      Encontro e, List<PresencaNoClube> marcadas, List<TurmaEmAula> todas) {
    Map<Long, Long> lugares = lugares(e, marcadas, todas);
    Map<Long, AlunoResumo> pessoas = cadastro.achar(lugares.keySet());
    Map<Long, TurmaEmAula> porId =
        todas.stream().collect(Collectors.toMap(TurmaEmAula::id, Function.identity()));
    Map<Long, AlunoDoClube> l = new LinkedHashMap<>();
    lugares.forEach((aluno, turma) -> {
      TurmaEmAula t = porId.get(turma);
      l.put(aluno, new AlunoDoClube(aluno, pessoas.get(aluno).nome(), turma, t.nome(), t.emoji()));
    });
    return l;
  }

  /** A que encontros o aluno foi, do mais recente para trás. */
  public List<Ida> doAluno(long alunoId, UsuarioAtual quem) {
    alunos.conferirAlcance(alunoId, quem);
    Map<Long, String> nomes =
        turmas.todas().stream().collect(Collectors.toMap(TurmaEmAula::id, TurmaEmAula::nome));
    return presencas.doAluno(alunoId).stream()
        .map(p -> {
          var e = p.encontro();
          return new Ida(
              e.id(), e.dados().data(), e.dados().tema(), nomes.get(p.turmaId()), p.venceu());
        })
        .toList();
  }

  @Override
  public List<DoProfessor> de(UsuarioAtual quem, String hora, int dias) {
    if (!quem.pode(VER)) return List.of();
    LocalDate hoje = Datas.hoje();
    return vistos(
            encontros
                .findByProfessorIdAndDataGreaterThanEqualOrderByDataAscInicioAscIdAsc(
                    quem.colaboradorId(), hoje.minusDays(dias))
                .stream()
                .filter(e -> !e.dados().data().isBefore(hoje) || !e.registrado())
                .toList(),
            quem)
        .stream()
        .map(e -> {
          boolean eHoje = e.data().equals(hoje);
          boolean acabou = e.data().isBefore(hoje) || (eHoje && e.fim().compareTo(hora) <= 0);
          return new DoProfessor(
              e, eHoje && !acabou && e.inicio().compareTo(hora) <= 0, acabou && !e.registrado());
        })
        .toList();
  }
}
