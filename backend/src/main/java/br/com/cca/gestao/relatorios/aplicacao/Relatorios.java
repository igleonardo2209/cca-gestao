package br.com.cca.gestao.relatorios.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.anoletivo.aplicacao.AnosLetivos;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.IdiomaResumo;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.LivroResumo;
import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.Consultas;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import br.com.cca.gestao.configuracao.aplicacao.Papel;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.equipe.aplicacao.Pessoa;
import br.com.cca.gestao.frequencia.aplicacao.AulasNosRelatorios;
import br.com.cca.gestao.frequencia.aplicacao.AulasNosRelatorios.AulaDada;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Relatórios da escola: só leitura, com as mesmas contas das outras telas. */
@Service
@Transactional
public class Relatorios {
  private static final String VER = "relatorios:ver";

  /**
   * @param de {@code null}, como {@code ate}, nos relatórios sem período
   */
  public record Relatorio(
      String id, LocalDate de, LocalDate ate, @JsonUnwrapped Tabela tabela, Papel escola) {}

  public record Escolha(long id, String nome) {}

  /** O que há para escolher nos filtros. */
  public record Opcoes(
      List<Integer> anos,
      List<String> idiomas,
      List<String> niveis,
      List<Escolha> turmas,
      List<Escolha> livros,
      List<Escolha> professores) {}

  private final CadastroDeAlunos alunos;
  private final LivrosDasTurmas livros;
  private final Equipe equipe;
  private final Catalogo catalogo;
  private final AnosLetivos anos;
  private final Configuracoes configuracoes;
  private final Consultas consultas;
  private final AulasNosRelatorios aulas;
  private final SobreAlunos sobreAlunos;
  private final SobreFrequencia sobreFrequencia;
  private final SobreNotas sobreNotas;
  private final SobreTurmas sobreTurmas;
  private final SobreProfessores sobreProfessores;

  Relatorios(
      CadastroDeAlunos alunos,
      LivrosDasTurmas livros,
      Equipe equipe,
      Catalogo catalogo,
      AnosLetivos anos,
      Configuracoes configuracoes,
      Consultas consultas,
      AulasNosRelatorios aulas,
      SobreAlunos sobreAlunos,
      SobreFrequencia sobreFrequencia,
      SobreNotas sobreNotas,
      SobreTurmas sobreTurmas,
      SobreProfessores sobreProfessores) {
    this.alunos = alunos;
    this.livros = livros;
    this.equipe = equipe;
    this.catalogo = catalogo;
    this.anos = anos;
    this.configuracoes = configuracoes;
    this.consultas = consultas;
    this.aulas = aulas;
    this.sobreAlunos = sobreAlunos;
    this.sobreFrequencia = sobreFrequencia;
    this.sobreNotas = sobreNotas;
    this.sobreTurmas = sobreTurmas;
    this.sobreProfessores = sobreProfessores;
  }

  @Transactional(readOnly = true)
  public Opcoes opcoes(UsuarioAtual quem) {
    Collection<LivroResumo> todos = catalogo.livros().values();
    return new Opcoes(
        Stream.concat(
                anos.listar().stream().map(AnosLetivos.Visto::ano),
                Stream.of(Datas.hoje().getYear()))
            .distinct()
            .sorted(Comparator.reverseOrder())
            .toList(),
        catalogo.idiomas().stream().map(IdiomaResumo::nome).toList(),
        todos.stream()
            .map(LivroResumo::nivel)
            .filter(Objects::nonNull)
            .distinct()
            .sorted()
            .toList(),
        escolhas(
            livros.visiveis(VER, quem).stream().filter(t -> !t.passado()).toList(),
            TurmaNoLivro::turmaId,
            TurmaNoLivro::turma),
        escolhas(todos, LivroResumo::id, LivroResumo::nome),
        escolhas(
            equipe.todas().stream().filter(Pessoa::professor).toList(), Pessoa::id, Pessoa::nome));
  }

  private static <T> List<Escolha> escolhas(
      Collection<T> l, Function<T, Long> id, Function<T, String> nome) {
    return l.stream()
        .map(x -> new Escolha(id.apply(x), nome.apply(x)))
        .sorted(Comparator.comparing(Escolha::nome, Contas.alfabetica()))
        .toList();
  }

  /** Fica na auditoria como consulta: um relatório reúne dados de muitos alunos de uma vez. */
  public Relatorio gerar(String id, Filtros f, UsuarioAtual quem) {
    TipoDeRelatorio tipo = TipoDeRelatorio.de(id).orElseThrow(Falha::naoEncontrado);
    if (!tipo.exige().stream().allMatch(quem::pode)) throw new Falha(403, "sem_permissao");
    Filtros.Periodo periodo = tipo.comPeriodo() ? f.periodo() : null;
    Consulta c =
        new Consulta(
            quem,
            f,
            periodo,
            alunos.todos(),
            livros.visiveis(VER, quem),
            equipe.todas().stream().collect(Collectors.toMap(Pessoa::id, Pessoa::nome)));
    Tabela t = montar(tipo, c);
    consultas.registrar(
        new Auditavel.Registro("relatorios", "relatorio", id, null, null, id, "/relatorios/" + id));
    return new Relatorio(
        id,
        periodo == null ? null : periodo.de(),
        periodo == null ? null : periodo.ate(),
        t,
        configuracoes.papel(Configuracoes.Uso.BOLETINS));
  }

  private Tabela montar(TipoDeRelatorio tipo, Consulta c) {
    return switch (tipo) {
      case ALUNOS -> sobreAlunos.cadastro(c);
      case HISTORICO -> sobreAlunos.historico(c);
      case FREQUENCIA_ALUNOS -> sobreFrequencia.porAluno(c);
      case FREQUENCIA_TURMAS -> sobreFrequencia.porTurma(c);
      case FALTAS -> sobreFrequencia.faltas(c);
      case NOTAS -> sobreNotas.lancadas(c);
      case MEDIAS_ALUNOS -> sobreNotas.mediasDosAlunos(c);
      case MEDIAS_TURMAS -> sobreNotas.mediasDasTurmas(c);
      case RECUPERACOES -> sobreNotas.recuperacoes(c);
      case APROVACAO -> sobreNotas.aprovacao(c);
      case RISCOS -> sobreNotas.riscos(c);
      case TURMAS -> sobreTurmas.ocupacao(c);
      case PROFESSORES -> sobreProfessores.atividade(c);
      case DESEMPENHO -> sobreProfessores.desempenho(c);
      case AUSENCIAS -> sobreProfessores.ausencias(c);
      case SUBSTITUICOES -> sobreTurmas.substituicoes(c, diasDeAula());
    };
  }

  /** De todos os tempos: a substituição pode começar antes do período. */
  private Map<Long, List<LocalDate>> diasDeAula() {
    return aulas.dadas(LocalDate.of(1900, 1, 1), LocalDate.of(2200, 1, 1)).stream()
        .collect(
            Collectors.groupingBy(
                AulaDada::turmaId, Collectors.mapping(AulaDada::data, Collectors.toList())));
  }
}
