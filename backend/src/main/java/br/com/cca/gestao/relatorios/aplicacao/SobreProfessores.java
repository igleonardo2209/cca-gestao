package br.com.cca.gestao.relatorios.aplicacao;

import br.com.cca.gestao.avaliacoes.aplicacao.NotasNosRelatorios;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasNosRelatorios.LivroAvaliado;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasNosRelatorios.NoLivro;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasNosRelatorios.ResultadoFinal;
import br.com.cca.gestao.calendario.aplicacao.Agenda;
import br.com.cca.gestao.calendario.aplicacao.Agendas;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.equipe.aplicacao.Equipe.AusenciaVista;
import br.com.cca.gestao.equipe.aplicacao.Equipe.ComAusencias;
import br.com.cca.gestao.frequencia.aplicacao.AulasNosRelatorios;
import br.com.cca.gestao.frequencia.aplicacao.AulasNosRelatorios.AulaDada;
import br.com.cca.gestao.planejamento.aplicacao.Planejamento;
import br.com.cca.gestao.relatorios.aplicacao.Tabela.Linha;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

@Component
class SobreProfessores {
  private record DiaDeAula(long turmaId, LocalDate data) {}

  private final Equipe equipe;
  private final AulasNosRelatorios aulas;
  private final TurmasEmAula turmas;
  private final Agendas agendas;
  private final Planejamento planejamento;
  private final NotasNosRelatorios notas;

  SobreProfessores(
      Equipe equipe,
      AulasNosRelatorios aulas,
      TurmasEmAula turmas,
      Agendas agendas,
      Planejamento planejamento,
      NotasNosRelatorios notas) {
    this.equipe = equipe;
    this.aulas = aulas;
    this.turmas = turmas;
    this.agendas = agendas;
    this.planejamento = planejamento;
    this.notas = notas;
  }

  private List<ComAusencias> professores(Consulta c) {
    return equipe.professoresComAusencias().stream()
        .filter(p -> c.professor(p.id()))
        .sorted(Comparator.comparing(ComAusencias::nome, Contas.alfabetica()))
        .toList();
  }

  private static Linha identificar(ComAusencias p) {
    return new Linha().com("codigo", p.codigo()).com("professor", p.nome());
  }

  Tabela atividade(Consulta c) {
    Map<Long, TurmaEmAula> visiveis =
        turmas.visiveis(TipoDeRelatorio.Exigida.FREQUENCIA, c.quem()).stream()
            .collect(Collectors.toMap(TurmaEmAula::id, Function.identity()));
    List<AulaDada> dadas =
        aulas.dadas(c.de(), c.ate()).stream()
            .filter(a -> visiveis.containsKey(a.turmaId()))
            .toList();
    Map<Long, List<AulaDada>> porProfessor =
        dadas.stream()
            .collect(Collectors.groupingBy(a -> visiveis.get(a.turmaId()).quemDeu(a.data())));
    Map<Long, Integer> semChamada = semChamada(c, visiveis.values(), dadas);
    boolean planeja = c.quem().pode("planejamento:ver");
    Map<Long, Integer> semPlano = planeja ? planejamento.semPlano(c.quem()) : Map.of();
    List<TurmaNoLivro> atuais = c.atuais(false).stream().filter(TurmaNoLivro::emCurso).toList();
    List<Linha> linhas = new ArrayList<>();
    for (ComAusencias p : professores(c)) {
      List<TurmaNoLivro> suas = atuais.stream().filter(t -> t.professorId() == p.id()).toList();
      List<AulaDada> deu = porProfessor.getOrDefault(p.id(), List.of());
      long presencas = deu.stream().mapToLong(AulaDada::presencas).sum();
      long faltas = deu.stream().mapToLong(AulaDada::faltas).sum();
      Linha l =
          identificar(p)
              .com("turmas", suas.size())
              .com("alunos", suas.stream().flatMap(t -> t.alunos().stream()).distinct().count())
              .com("registradas", deu.size())
              .com("sem_chamada", semChamada.getOrDefault(p.id(), 0))
              .com("frequencia", Contas.parte(presencas, presencas + faltas))
              .com(
                  "substituicoes",
                  visiveis.values().stream()
                      .flatMap(t -> t.substitutos().stream())
                      .filter(s -> s.id() == p.id() && c.tocaOPeriodo(s.inicio(), s.fim()))
                      .count())
              .com("faltas_professor", contar(c, p, "FALTA"))
              .com("atrasos", contar(c, p, "ATRASO"));
      if (planeja) l.com("sem_plano", semPlano.getOrDefault(p.id(), 0));
      linhas.add(l);
    }
    return new Tabela(
        Tabela.juntar(
            Partes.PROFESSOR,
            Tabela.numeros("turmas", "alunos", "registradas", "sem_chamada"),
            Tabela.percentual("frequencia"),
            Tabela.numeros("substituicoes", "faltas_professor", "atrasos"),
            planeja ? Tabela.numeros("sem_plano") : List.of()),
        linhas,
        List.of(
            Tabela.total("registradas", Tabela.soma(linhas, "registradas")),
            Tabela.total("sem_chamada", Tabela.soma(linhas, "sem_chamada"))));
  }

  private static long contar(Consulta c, ComAusencias p, String tipo) {
    return p.ausencias().stream()
        .filter(a -> a.tipo().equals(tipo) && c.tocaOPeriodo(a.inicio(), a.fim()))
        .count();
  }

  /** Dias de aula já passados em que ninguém fez a chamada, por quem daria a aula. */
  private Map<Long, Integer> semChamada(
      Consulta c, Iterable<TurmaEmAula> visiveis, List<AulaDada> dadas) {
    LocalDate ontem = Datas.hoje().minusDays(1);
    LocalDate fim = c.ate().isBefore(ontem) ? c.ate() : ontem;
    Map<Long, Integer> n = new HashMap<>();
    if (c.de().isAfter(fim)) return n;
    Agenda agenda = agendas.entre(c.de(), fim);
    Set<DiaDeAula> feitas = new HashSet<>();
    dadas.forEach(a -> feitas.add(new DiaDeAula(a.turmaId(), a.data())));
    for (TurmaEmAula t : visiveis) {
      LocalDate doAno = LocalDate.of(t.ano(), 1, 1);
      for (LocalDate d = c.de().isAfter(doAno) ? c.de() : doAno; !d.isAfter(fim); d = d.plusDays(1))
        if (!feitas.contains(new DiaDeAula(t.id(), d)) && agenda.temAula(t, d))
          n.merge(t.quemDeu(d), 1, Integer::sum);
    }
    return n;
  }

  /** Só quem tem turma com avaliação ou livro já fechado. */
  Tabela desempenho(Consulta c) {
    List<LivroAvaliado> livros = notas.medias(c.livros());
    Map<Long, List<ResultadoFinal>> finais = new HashMap<>();
    for (ResultadoFinal r : notas.finais()) {
      TurmaNoLivro t = c.livro(r.turmaId(), r.ciclo());
      if (t != null) finais.computeIfAbsent(t.professorId(), k -> new ArrayList<>()).add(r);
    }
    List<Linha> linhas = new ArrayList<>();
    for (ComAusencias p : professores(c)) {
      List<LivroAvaliado> seus =
          livros.stream().filter(x -> x.turma().professorId() == p.id()).toList();
      List<ResultadoFinal> r = finais.getOrDefault(p.id(), List.of());
      if (seus.isEmpty() && r.isEmpty()) continue;
      List<NoLivro> alunos = seus.stream().flatMap(x -> x.alunos().stream()).toList();
      var medias = SobreNotas.mediasDe(alunos);
      long aprovados = r.stream().filter(x -> x.resultado().equals("APROVADO")).count();
      linhas.add(
          identificar(p)
              .com("turmas", seus.stream().map(x -> x.turma().turmaId()).distinct().count())
              .com("com_media", medias.size())
              .com("media", Contas.media(medias))
              .com("em_recuperacao", SobreNotas.emRecuperacao(alunos))
              .com("aprovados", aprovados)
              .com("reprovados", r.size() - aprovados)
              .com("aprovacao", Contas.parte(aprovados, r.size())));
    }
    return new Tabela(
        Tabela.juntar(
            Partes.PROFESSOR,
            Tabela.numeros(
                "turmas", "com_media", "media", "em_recuperacao", "aprovados", "reprovados"),
            Tabela.percentual("aprovacao")),
        linhas,
        SobreNotas.resumoFinal(
            Tabela.soma(linhas, "aprovados"), Tabela.soma(linhas, "reprovados")));
  }

  /** O motivo fica só na ficha: pode tratar de saúde. */
  Tabela ausencias(Consulta c) {
    List<Linha> linhas = new ArrayList<>();
    for (ComAusencias p : professores(c))
      for (AusenciaVista a : p.ausencias())
        if (c.tocaOPeriodo(a.inicio(), a.fim()) && c.situacao("ausencias." + a.tipo()))
          linhas.add(
              identificar(p)
                  .com("tipo", "ausencias." + a.tipo())
                  .com("inicio", a.inicio())
                  .com("fim", a.fim())
                  .com("minutos", a.minutos())
                  .com("justificada", a.justificada() ? "relatorios.sim" : "relatorios.nao"));
    linhas.sort(Comparator.comparing((Linha l) -> (LocalDate) l.get("inicio")).reversed());
    return new Tabela(
        Tabela.juntar(
            Partes.PROFESSOR,
            Tabela.chaves("tipo"),
            Tabela.datas("inicio", "fim"),
            Tabela.numeros("minutos"),
            Tabela.chaves("justificada")),
        linhas,
        List.of(
            Tabela.total("faltas_professor", Tabela.contar(linhas, "tipo", "ausencias.FALTA")),
            Tabela.total("atrasos", Tabela.contar(linhas, "tipo", "ausencias.ATRASO"))));
  }
}
