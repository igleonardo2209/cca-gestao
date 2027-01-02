package br.com.cca.gestao.equipe.aplicacao;

import br.com.cca.gestao.catalogo.aplicacao.UsoDosIdiomas;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.equipe.dominio.Colaborador;
import br.com.cca.gestao.equipe.infra.AusenciaRepository;
import br.com.cca.gestao.equipe.infra.ColaboradorRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Porta do módulo da equipe para os demais. */
@Service
@Transactional(readOnly = true)
public class Equipe implements UsoDosIdiomas {
  private final ColaboradorRepository colaboradores;
  private final AusenciaRepository ausencias;

  Equipe(ColaboradorRepository colaboradores, AusenciaRepository ausencias) {
    this.ausencias = ausencias;
    this.colaboradores = colaboradores;
  }

  @Override
  public boolean idiomaCitado(String nome) {
    return colaboradores.daoIdioma(nome);
  }

  public Optional<Pessoa> achar(long id) {
    return colaboradores.findById(id).map(Equipe::pessoa);
  }

  public Optional<Professor> professor(long id) {
    return colaboradores
        .findByIdAndTipo(id, Colaborador.Tipo.PROFESSOR)
        .map(c -> professores(List.of(c)).getFirst());
  }

  public List<Professor> professoresAtivos() {
    return professores(
        colaboradores.findByAtivoTrueAndTipoNotOrderByNome(Colaborador.Tipo.PAINEL).stream()
            .filter(c -> c.tipo() == Colaborador.Tipo.PROFESSOR)
            .toList());
  }

  private List<Professor> professores(List<Colaborador> l) {
    Map<Long, List<Professor.Ausencia>> faltas =
        ausencias.findByColaboradorIdInOrderById(l.stream().map(Colaborador::id).toList()).stream()
            .collect(
                Collectors.groupingBy(
                    a -> a.colaboradorId(),
                    Collectors.mapping(
                        a -> new Professor.Ausencia(a.tipo().name(), a.inicio(), a.fim()),
                        Collectors.toList())));
    return l.stream()
        .map(c -> {
          Colaborador.Dados d = c.dados();
          return new Professor(
              c.id(),
              d.nome(),
              d.ativo(),
              d.idiomas(),
              d.disponibilidade(),
              faltas.getOrDefault(c.id(), List.of()));
        })
        .toList();
  }

  /**
   * @param tipo FALTA, ATRASO, FERIAS ou AFASTAMENTO
   */
  public record AusenciaVista(
      String tipo, LocalDate inicio, LocalDate fim, Integer minutos, boolean justificada) {}

  public record ComAusencias(long id, String codigo, String nome, List<AusenciaVista> ausencias) {}

  /** Todos os professores, inclusive quem já saiu. O motivo da ausência fica só na ficha. */
  public List<ComAusencias> professoresComAusencias() {
    List<Colaborador> l =
        colaboradores.findAll().stream()
            .filter(c -> c.tipo() == Colaborador.Tipo.PROFESSOR)
            .toList();
    Map<Long, List<AusenciaVista>> faltas =
        ausencias.findByColaboradorIdInOrderById(l.stream().map(Colaborador::id).toList()).stream()
            .collect(
                Collectors.groupingBy(
                    a -> a.colaboradorId(),
                    Collectors.mapping(
                        a ->
                            new AusenciaVista(
                                a.tipo().name(), a.inicio(), a.fim(), a.minutos(), a.justificada()),
                        Collectors.toList())));
    return l.stream()
        .map(c ->
            new ComAusencias(c.id(), c.codigo(), c.nome(), faltas.getOrDefault(c.id(), List.of())))
        .toList();
  }

  /**
   * @param tipo professores ou funcionarios
   */
  public record Aniversario(long id, String tipo, String nome, LocalDate nascimento, String setor) {
    /** Sem dado pessoal em registro que imprima o objeto. */
    @Override
    public String toString() {
      return "Aniversario[" + id + "]";
    }
  }

  /** De quem está na escola e tem a data no cadastro. */
  public List<Aniversario> aniversarios() {
    return colaboradores.findByAtivoTrueAndTipoNotOrderByNome(Colaborador.Tipo.PAINEL).stream()
        .filter(c -> c.dados().nascimento() != null)
        .map(c -> {
          Colaborador.Dados d = c.dados();
          return new Aniversario(c.id(), c.tipo().rota(), d.nome(), d.nascimento(), d.setor());
        })
        .toList();
  }

  /**
   * @param grupo PROFESSOR ou o cargo do funcionário
   * @param detalhe idiomas do professor ou setor do funcionário
   */
  public record NoMural(long id, String nome, String grupo, String detalhe) {}

  /** Quem está na escola, sem dado de contato. */
  public List<NoMural> noMural() {
    return colaboradores.findByAtivoTrueAndTipoNotOrderByNome(Colaborador.Tipo.PAINEL).stream()
        .map(c -> {
          Colaborador.Dados d = c.dados();
          boolean ensina = c.tipo() == Colaborador.Tipo.PROFESSOR;
          return new NoMural(
              c.id(),
              d.nome(),
              ensina ? "PROFESSOR" : d.cargo(),
              ensina ? String.join(", ", d.idiomas()) : d.setor());
        })
        .toList();
  }

  /** Inclui as contas da TV, que têm nome e número, mas não são de ninguém. */
  public List<Pessoa> todas() {
    return colaboradores.findAll().stream().map(Equipe::pessoa).toList();
  }

  public List<Pessoa> ativas() {
    return colaboradores.findByAtivoTrueAndTipoNotOrderByNome(Colaborador.Tipo.PAINEL).stream()
        .map(Equipe::pessoa)
        .toList();
  }

  @Transactional
  public Pessoa cadastrarFuncionario(String nome, String email, String cargo) {
    return cadastrar("FUN", Colaborador.Tipo.FUNCIONARIO, nome, email, cargo);
  }

  /** O cadastro da TV da recepção. */
  @Transactional
  public Pessoa cadastrarPainel(String nome) {
    return cadastrar("TV", Colaborador.Tipo.PAINEL, nome, "", "PAINEL");
  }

  private Pessoa cadastrar(
      String prefixo, Colaborador.Tipo tipo, String nome, String email, String cargo) {
    String codigo = "%s%03d".formatted(prefixo, colaboradores.contar(tipo) + 1);
    return pessoa(
        colaboradores.saveAndFlush(
            new Colaborador(
                codigo,
                tipo,
                nome,
                email,
                cargo,
                tipo == Colaborador.Tipo.PAINEL ? null : Datas.hoje())));
  }

  private static Pessoa pessoa(Colaborador c) {
    return new Pessoa(
        c.id(), c.codigo(), c.tipo().rota(), c.nome(), c.email(), c.cargo(), c.ativo());
  }
}
