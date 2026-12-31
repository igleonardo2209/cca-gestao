package br.com.cca.gestao.equipe.aplicacao;

import br.com.cca.gestao.arquivos.aplicacao.Fotos;
import br.com.cca.gestao.catalogo.aplicacao.Livros;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.auditoria.CampoAuditado;
import br.com.cca.gestao.compartilhado.auditoria.Consultas;
import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.historico.Movimentos.Movimento;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Contatos;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Endereco;
import br.com.cca.gestao.compartilhado.valor.Horario;
import br.com.cca.gestao.equipe.dominio.Ausencia;
import br.com.cca.gestao.equipe.dominio.Colaborador;
import br.com.cca.gestao.equipe.dominio.Colaborador.Dados;
import br.com.cca.gestao.equipe.dominio.Colaborador.Tipo;
import br.com.cca.gestao.equipe.infra.AusenciaRepository;
import br.com.cca.gestao.equipe.infra.ColaboradorRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Cadastro de professores e funcionários. */
@Service
@Transactional
public class Fichas {
  private static final Set<String> CARGOS = Set.of("DIRECAO", "COORDENACAO", "SECRETARIA", "OUTRO");

  public record AusenciaVista(
      long id,
      Ausencia.Tipo tipo,
      String inicio,
      String fim,
      Integer minutos,
      String motivo,
      boolean justificada) {}

  public record Completa(
      long id,
      String codigo,
      String tipo,
      String nome,
      String cpf,
      String nascimento,
      String telefone,
      String email,
      Endereco endereco,
      String admissao,
      String desligamento,
      boolean ativo,
      String cargo,
      String setor,
      String formacao,
      List<String> idiomas,
      List<Horario> disponibilidade,
      List<AusenciaVista> ausencias,
      List<TurmasDoProfessor.Turma> turmas,
      List<Movimento> movimentos,
      long foto) {
    @Override
    public String toString() {
      return "Completa[" + id + "]";
    }
  }

  public record NovaAusencia(
      Ausencia.Tipo tipo,
      LocalDate inicio,
      LocalDate fim,
      Integer minutos,
      String motivo,
      boolean justificada) {}

  private final ColaboradorRepository colaboradores;
  private final AusenciaRepository ausencias;
  private final Movimentos movimentos;
  private final Livros livros;
  private final List<GuardaDaEquipe> guardas;
  private final Auditoria auditoria;
  private final Consultas consultas;
  private final TurmasDoProfessor turmas;
  private final Fila fila;
  private final Avisos avisos;
  private final Fotos fotos;

  Fichas(
      ColaboradorRepository colaboradores,
      AusenciaRepository ausencias,
      Movimentos movimentos,
      Livros livros,
      List<GuardaDaEquipe> guardas,
      Auditoria auditoria,
      Consultas consultas,
      TurmasDoProfessor turmas,
      Fila fila,
      Avisos avisos,
      Fotos fotos) {
    this.fotos = fotos;
    this.avisos = avisos;
    this.colaboradores = colaboradores;
    this.ausencias = ausencias;
    this.movimentos = movimentos;
    this.livros = livros;
    this.guardas = guardas;
    this.auditoria = auditoria;
    this.consultas = consultas;
    this.turmas = turmas;
    this.fila = fila;
  }

  @Transactional(readOnly = true)
  public List<Completa> listar(Tipo tipo) {
    return montar(colaboradores.findByTipoOrderById(tipo));
  }

  /** Abrir a ficha deixa rastro. */
  public Completa ver(Tipo tipo, long id) {
    Colaborador c = colaboradores.findByIdAndTipo(id, tipo).orElseThrow(Falha::naoEncontrado);
    consultas.registrar(c.registro());
    return montar(c);
  }

  public Completa criar(Tipo tipo, Dados enviado, UsuarioAtual quem) {
    fila.entrar();
    Dados d = conferir(tipo, enviado, null);
    String codigo =
        "%s%03d".formatted(tipo == Tipo.PROFESSOR ? "PROF" : "FUN", colaboradores.contar(tipo) + 1);
    Colaborador c = colaboradores.saveAndFlush(new Colaborador(codigo, tipo, d));
    anotar(c, "CADASTRO", Map.of(), quem);
    return montar(c);
  }

  public Completa alterar(Tipo tipo, long id, Dados enviado, UsuarioAtual quem) {
    fila.entrar();
    Colaborador c = colaboradores.travar(id, tipo).orElseThrow(Falha::naoEncontrado);
    Dados d = conferir(tipo, enviado, c);
    Dados antes = c.dados();
    var mudanca =
        new GuardaDaEquipe.Mudanca(
            id, tipo == Tipo.PROFESSOR, d.ativo(), antes.ativo() && !d.ativo(), d.idiomas());
    for (GuardaDaEquipe g : guardas) g.conferir(mudanca, quem);
    c.mudar(d);
    colaboradores.flush();
    boolean cargo = !antes.cargo().equals(d.cargo());
    boolean setor = !antes.setor().equals(d.setor());
    boolean ativo = antes.ativo() != d.ativo();
    if (cargo) anotar(c, "CARGO", Map.of("cargo", d.cargo()), quem);
    if (setor)
      anotar(c, "SETOR", Map.of("de", ouTraco(antes.setor()), "para", ouTraco(d.setor())), quem);
    if (ativo) anotar(c, d.ativo() ? "ATIVACAO" : "DESATIVACAO", Map.of(), quem);
    if (!cargo && !setor && !ativo) anotar(c, "ALTERACAO", Map.of(), quem);
    return montar(c);
  }

  public Completa registrarAusencia(long id, NovaAusencia a, UsuarioAtual quem) {
    fila.entrar();
    Colaborador c = professor(id);
    ausencias.saveAndFlush(
        new Ausencia(
            id, a.tipo(), a.inicio(), a.fim(), a.minutos(), a.motivo().strip(), a.justificada()));
    ausenciaMudou(c, "AUSENCIA_" + a.tipo(), quem);
    // O motivo pode ser de saúde: não vai no aviso.
    avisos.aQuemPode(
        "ausencias:registrar",
        new Aviso(
            Aviso.Tipo.REGISTRO,
            a.inicio().equals(a.fim()) ? "AUSENCIA" : "AUSENCIA_PERIODO",
            Map.of(
                "nome", c.nome(),
                "ausencia", a.tipo().name(),
                "data", a.inicio().toString(),
                "ate", a.fim().toString()),
            "/professores/" + id),
        quem);
    return montar(c);
  }

  public Completa removerAusencia(long id, long ausenciaId, UsuarioAtual quem) {
    Colaborador c = professor(id);
    ausencias.delete(
        ausencias.findByIdAndColaboradorId(ausenciaId, id).orElseThrow(Falha::naoEncontrado));
    ausencias.flush();
    ausenciaMudou(c, "AUSENCIA_REMOVIDA", quem);
    return montar(c);
  }

  private Colaborador professor(long id) {
    return colaboradores.findByIdAndTipo(id, Tipo.PROFESSOR).orElseThrow(Falha::naoEncontrado);
  }

  /** O motivo pode ser de saúde: a auditoria diz só que mudou. */
  private void ausenciaMudou(Colaborador c, String movimento, UsuarioAtual quem) {
    anotar(c, movimento, Map.of(), quem);
    auditoria.registrar(
        Auditoria.Acao.ALTEROU,
        c.registro(),
        List.of(new CampoAuditado("ausencias", null, null, true)));
  }

  private Dados conferir(Tipo tipo, Dados e, Colaborador atual) {
    Dados d =
        new Dados(
            Contatos.nome(e.nome()),
            Contatos.digitos(e.cpf()),
            e.nascimento(),
            Contatos.digitos(e.telefone()),
            e.email().strip(),
            e.endereco().limpo(),
            e.admissao(),
            e.desligamento(),
            e.ativo(),
            e.cargo().strip(),
            e.setor().strip(),
            e.formacao().strip(),
            e.idiomas(),
            e.disponibilidade());
    Falha.exigir(!d.nome().isEmpty() && d.admissao() != null);
    Falha.exigir(Contatos.emailValido(d.email()) && Contatos.cpfValido(d.cpf()));
    Falha.exigir(Contatos.telefoneValido(d.telefone()));
    Falha.exigir(d.nascimento() == null || !d.nascimento().isAfter(Datas.hoje()));
    Falha.exigir(d.desligamento() == null || !d.desligamento().isBefore(d.admissao()));
    if (tipo == Tipo.PROFESSOR) {
      Falha.exigir(!d.idiomas().isEmpty() && livros.nomesDosIdiomas().containsAll(d.idiomas()));
      Falha.exigir(Set.copyOf(d.idiomas()).size() == d.idiomas().size());
      Falha.exigir(d.disponibilidade().stream().allMatch(Horario::emOrdem));
      if (Horario.algumSobreposto(d.disponibilidade()))
        throw new Falha(409, "disponibilidade_sobreposta");
    } else {
      Falha.exigir(CARGOS.contains(d.cargo()));
      Falha.exigir(d.idiomas().isEmpty() && d.disponibilidade().isEmpty());
    }
    if (!d.cpf().isEmpty())
      colaboradores
          .findByTipoAndCpf(tipo, d.cpf())
          .filter(x -> x != atual)
          .ifPresent(x -> {
            throw new Falha(409, "cpf_repetido", Map.of("codigo", x.codigo(), "nome", x.nome()));
          });
    return d;
  }

  private void anotar(Colaborador c, String tipo, Map<String, String> dados, UsuarioAtual quem) {
    movimentos.anotar(Movimentos.Ficha.EQUIPE, c.id(), tipo, dados, quem.nome());
  }

  private static String ouTraco(String v) {
    return v.isEmpty() ? "–" : v;
  }

  private Completa montar(Colaborador c) {
    return montar(List.of(c)).getFirst();
  }

  private List<Completa> montar(List<Colaborador> l) {
    List<Long> ids = l.stream().map(Colaborador::id).toList();
    Map<Long, List<Ausencia>> faltas =
        ausencias.findByColaboradorIdInOrderById(ids).stream()
            .collect(Collectors.groupingBy(Ausencia::colaboradorId));
    Map<Long, List<Movimento>> historico = movimentos.todos(Movimentos.Ficha.EQUIPE, ids);
    Map<Long, List<TurmasDoProfessor.Turma>> aulas = turmas.de(ids);
    Map<Long, Long> versoes = fotos.versoes(Fotos.Dono.EQUIPE, ids);
    return l.stream()
        .map(c ->
            montar(
                c,
                faltas.getOrDefault(c.id(), List.of()),
                aulas.getOrDefault(c.id(), List.of()),
                historico.getOrDefault(c.id(), List.of()),
                versoes.getOrDefault(c.id(), 0L)))
        .toList();
  }

  private static Completa montar(
      Colaborador c,
      List<Ausencia> faltas,
      List<TurmasDoProfessor.Turma> aulas,
      List<Movimento> historico,
      long foto) {
    Dados d = c.dados();
    return new Completa(
        c.id(),
        c.codigo(),
        c.tipo().rota(),
        d.nome(),
        d.cpf(),
        Datas.texto(d.nascimento()),
        d.telefone(),
        d.email(),
        d.endereco(),
        Datas.texto(d.admissao()),
        Datas.texto(d.desligamento()),
        d.ativo(),
        d.cargo(),
        d.setor(),
        d.formacao(),
        d.idiomas(),
        d.disponibilidade(),
        faltas.stream()
            .map(a ->
                new AusenciaVista(
                    a.id(),
                    a.tipo(),
                    a.inicio().toString(),
                    a.fim().toString(),
                    a.minutos(),
                    a.motivo(),
                    a.justificada()))
            .toList(),
        aulas,
        historico,
        foto);
  }
}
