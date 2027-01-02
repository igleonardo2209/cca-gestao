package br.com.cca.gestao.turmas.aplicacao;

import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Horario;
import br.com.cca.gestao.equipe.aplicacao.Professor;
import br.com.cca.gestao.turmas.dominio.Substituicao;
import br.com.cca.gestao.turmas.dominio.Turma;
import br.com.cca.gestao.turmas.dominio.Vinculo;
import br.com.cca.gestao.turmas.infra.SubstituicaoRepository;
import br.com.cca.gestao.turmas.infra.TurmaRepository;
import br.com.cca.gestao.turmas.infra.VinculoRepository;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Choques de horário e de lotação. Impedem por padrão; a direção pode autorizar. */
@Component
class Conflitos {
  /** Em vez de "para sempre", que o banco não sabe comparar com o fim de uma ausência. */
  private static final LocalDate SEM_FIM = LocalDate.of(9999, 12, 31);

  record Periodo(LocalDate inicio, LocalDate fim) {}

  private final TurmaRepository turmas;
  private final VinculoRepository vinculos;
  private final SubstituicaoRepository substituicoes;
  private final Movimentos movimentos;

  Conflitos(
      TurmaRepository turmas,
      VinculoRepository vinculos,
      SubstituicaoRepository substituicoes,
      Movimentos movimentos) {
    this.turmas = turmas;
    this.vinculos = vinculos;
    this.substituicoes = substituicoes;
    this.movimentos = movimentos;
  }

  /**
   * @param foraEsta a turma que está sendo gravada
   * @param periodo da substituição; {@code null} vale de hoje em diante, porque a turma continua de
   *     um ano para o outro
   */
  List<Conflito> doProfessor(Professor p, List<Horario> horarios, Long foraEsta, Periodo periodo) {
    LocalDate de = periodo == null ? Datas.hoje() : periodo.inicio;
    LocalDate ate = periodo == null ? SEM_FIM : periodo.fim;
    Set<Long> substitui =
        substituicoes.findByFimGreaterThanEqualOrderById(de).stream()
            .filter(s -> s.substitutoId() == p.id() && s.noPeriodo(de, ate))
            .map(Substituicao::turmaId)
            .collect(Collectors.toSet());
    List<Conflito> r = new ArrayList<>();
    for (Turma t : turmas.findBySituacaoOrderById(Turma.Situacao.ATIVA)) {
      if (t.id().equals(foraEsta)) continue;
      if (t.atual().professorId() != p.id() && !substitui.contains(t.id())) continue;
      choque(horarios, t)
          .ifPresent(h ->
              r.add(
                  new Conflito(
                      Conflito.Tipo.PROFESSOR_OCUPADO,
                      Map.of(
                          "professor",
                          p.nome(),
                          "turma",
                          t.nome(),
                          "dia",
                          h.dia(),
                          "horas",
                          horas(h)))));
    }
    // Sem nenhum horário cadastrado, a disponibilidade é desconhecida e não gera conflito.
    if (!p.disponibilidade().isEmpty())
      for (Horario h : horarios)
        if (!cobre(p.disponibilidade(), h))
          r.add(
              new Conflito(
                  Conflito.Tipo.PROFESSOR_INDISPONIVEL,
                  Map.of("professor", p.nome(), "dia", h.dia(), "horas", horas(h))));
    p.ausencias().stream()
        // Uma falta avulsa não impede ser titular, só substituir naquele dia.
        .filter(a -> !a.tipo().equals("ATRASO") && (periodo != null || !a.tipo().equals("FALTA")))
        .filter(a -> !a.inicio().isAfter(ate) && !a.fim().isBefore(de))
        .findFirst()
        .ifPresent(a ->
            r.add(
                new Conflito(
                    Conflito.Tipo.PROFESSOR_AUSENTE,
                    Map.of(
                        "professor",
                        p.nome(),
                        "inicio",
                        a.inicio().toString(),
                        "fim",
                        a.fim().toString()))));
    return r;
  }

  List<Conflito> doAluno(long alunoId, String nome, List<Horario> horarios, Set<Long> foraEstas) {
    Set<Long> dele =
        vinculos.findByAlunoIdAndFimIsNullOrderById(alunoId).stream()
            .map(Vinculo::turmaId)
            .filter(id -> !foraEstas.contains(id))
            .collect(Collectors.toSet());
    List<Conflito> r = new ArrayList<>();
    for (Turma t : turmas.findAllById(dele))
      choque(horarios, t)
          .ifPresent(h ->
              r.add(
                  new Conflito(
                      Conflito.Tipo.ALUNO_OCUPADO,
                      Map.of(
                          "aluno", nome, "turma", t.nome(), "dia", h.dia(), "horas", horas(h)))));
    return r;
  }

  static Conflito lotada(String turma, int capacidade) {
    return new Conflito(
        Conflito.Tipo.TURMA_LOTADA, Map.of("turma", turma, "capacidade", capacidade));
  }

  /** Antes de gravar qualquer coisa. */
  static void resolver(List<Conflito> conflitos, boolean autorizar, UsuarioAtual quem) {
    if (conflitos.isEmpty()) return;
    if (!autorizar) throw new Falha(409, "conflitos", Map.of("conflitos", conflitos));
    if (!quem.pode("excecoes:autorizar")) throw new Falha(403, "sem_permissao");
  }

  /** Cada tipo dispensado fica uma vez no histórico da turma. */
  void registrar(List<Conflito> conflitos, long turmaId, UsuarioAtual quem) {
    conflitos.stream()
        .map(c -> c.tipo().name())
        .distinct()
        .forEach(tipo ->
            movimentos.anotar(
                Movimentos.Ficha.TURMA, turmaId, "EXCECAO", Map.of("conflito", tipo), quem.nome()));
  }

  private static Optional<Horario> choque(List<Horario> horarios, Turma t) {
    return horarios.stream().filter(h -> t.horarios().stream().anyMatch(h::sobrepoe)).findFirst();
  }

  /** Verdadeiro se os horários disponíveis, somados, cobrem a aula inteira. */
  private static boolean cobre(List<Horario> disponiveis, Horario aula) {
    String ate = aula.inicio();
    for (Horario d :
        disponiveis.stream()
            .filter(x -> x.dia() == aula.dia())
            .sorted(Comparator.comparing(Horario::inicio))
            .toList())
      if (d.inicio().compareTo(ate) <= 0 && d.fim().compareTo(ate) > 0) ate = d.fim();
    return ate.compareTo(aula.fim()) >= 0;
  }

  private static String horas(Horario h) {
    return h.inicio() + "–" + h.fim();
  }
}
