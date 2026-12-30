package br.com.cca.gestao.turmas.aplicacao;

import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Horario;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.equipe.aplicacao.Professor;
import br.com.cca.gestao.turmas.dominio.Substituicao;
import br.com.cca.gestao.turmas.dominio.Turma;
import br.com.cca.gestao.turmas.infra.SubstituicaoRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Outro professor no lugar do titular, por um período. */
@Service
@Transactional
public class Substituicoes {
  public record Nova(
      long substitutoId, LocalDate inicio, LocalDate fim, String motivo, boolean autorizar) {}

  private final SubstituicaoRepository substituicoes;
  private final Turmas turmas;
  private final LeituraDeTurmas leitura;
  private final Conflitos conflitos;
  private final Equipe equipe;
  private final Catalogo catalogo;
  private final Movimentos movimentos;
  private final Fila fila;

  Substituicoes(
      SubstituicaoRepository substituicoes,
      Turmas turmas,
      LeituraDeTurmas leitura,
      Conflitos conflitos,
      Equipe equipe,
      Catalogo catalogo,
      Movimentos movimentos,
      Fila fila) {
    this.substituicoes = substituicoes;
    this.turmas = turmas;
    this.leitura = leitura;
    this.conflitos = conflitos;
    this.equipe = equipe;
    this.catalogo = catalogo;
    this.movimentos = movimentos;
    this.fila = fila;
  }

  public LeituraDeTurmas.Completa marcar(long turmaId, Nova n, UsuarioAtual quem) {
    fila.entrar();
    Turma t = turmas.paraMudar(turmaId, quem);
    Professor p = equipe.professor(n.substitutoId).orElseThrow(Falha::invalido);
    Falha.exigir(p.ativo() && p.id() != t.atual().professorId());
    Falha.exigir(!n.fim.isBefore(n.inicio) && !n.motivo.isBlank());
    if (!p.idiomas().contains(catalogo.livros().get(t.atual().livroId()).idioma()))
      throw new Falha(409, "professor_idioma");
    if (substituicoes.findByTurmaIdOrderByInicioDescIdDesc(turmaId).stream()
        .anyMatch(s -> s.noPeriodo(n.inicio, n.fim))) throw new Falha(409, "substituicao_repetida");
    Set<Integer> dias =
        n.inicio
            .datesUntil(n.fim.plusDays(1))
            .limit(7)
            .map(d -> d.getDayOfWeek().getValue())
            .collect(Collectors.toSet());
    List<Horario> aulas = t.horarios().stream().filter(h -> dias.contains(h.dia())).toList();
    if (aulas.isEmpty()) throw new Falha(409, "sem_aula_no_periodo");
    List<Conflito> l =
        conflitos.doProfessor(p, aulas, turmaId, new Conflitos.Periodo(n.inicio, n.fim));
    Conflitos.resolver(l, n.autorizar, quem);
    substituicoes.saveAndFlush(
        new Substituicao(t, p.id(), n.inicio, n.fim, n.motivo.strip(), quem.nome()));
    conflitos.registrar(l, turmaId, quem);
    anotar(turmaId, "SUBSTITUICAO", Map.of("substituto", p.nome()), quem);
    return leitura.montar(t);
  }

  public LeituraDeTurmas.Completa remover(long turmaId, long id, UsuarioAtual quem) {
    fila.entrar();
    Turma t = turmas.paraMudar(turmaId, quem);
    substituicoes.delete(
        substituicoes.findByIdAndTurmaId(id, turmaId).orElseThrow(Falha::naoEncontrado));
    substituicoes.flush();
    anotar(turmaId, "SUBSTITUICAO_REMOVIDA", Map.of(), quem);
    return leitura.montar(t);
  }

  private void anotar(long turmaId, String tipo, Map<String, String> dados, UsuarioAtual quem) {
    movimentos.anotar(Movimentos.Ficha.TURMA, turmaId, tipo, dados, quem.nome());
  }
}
