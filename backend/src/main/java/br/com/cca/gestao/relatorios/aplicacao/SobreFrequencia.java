package br.com.cca.gestao.relatorios.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.frequencia.aplicacao.AulasNosRelatorios;
import br.com.cca.gestao.frequencia.aplicacao.AulasNosRelatorios.AulaDada;
import br.com.cca.gestao.frequencia.aplicacao.AulasNosRelatorios.Falta;
import br.com.cca.gestao.frequencia.aplicacao.Totais;
import br.com.cca.gestao.relatorios.aplicacao.Tabela.Coluna;
import br.com.cca.gestao.relatorios.aplicacao.Tabela.Linha;
import br.com.cca.gestao.relatorios.aplicacao.Tabela.Total;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula.Passagem;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Component;

@Component
class SobreFrequencia {
  private static final List<Coluna> PRESENCAS =
      Tabela.juntar(
          Tabela.numeros("presencas", "faltas", "justificadas"), Tabela.percentual("frequencia"));

  private record NoIdioma(long alunoId, long idiomaId) {}

  private record Ultima(TurmaEmAula turma, Passagem passagem) {
    private boolean depoisDe(Ultima x) {
      if (x == null || passagem.fim() == null) return true;
      return x.passagem.fim() != null && passagem.fim().isAfter(x.passagem.fim());
    }
  }

  private final AulasNosRelatorios aulas;
  private final TurmasEmAula turmas;

  SobreFrequencia(AulasNosRelatorios aulas, TurmasEmAula turmas) {
    this.aulas = aulas;
    this.turmas = turmas;
  }

  private static Linha contar(Linha l, long presencas, long faltas, long justificadas) {
    return l.com("presencas", presencas)
        .com("faltas", faltas)
        .com("justificadas", justificadas)
        .com("frequencia", Contas.parte(presencas, presencas + faltas));
  }

  private static Stream<Total> resumo(List<Linha> linhas) {
    long presencas = Tabela.soma(linhas, "presencas");
    long faltas = Tabela.soma(linhas, "faltas");
    return Stream.of(
        Tabela.percentual("frequencia", Contas.parte(presencas, presencas + faltas)),
        Tabela.total("faltas", faltas),
        Tabela.total("justificadas", Tabela.soma(linhas, "justificadas")));
  }

  /** A conta da tela de Frequência: o aluno no idioma, mesmo que tenha trocado de turma. */
  Tabela porAluno(Consulta c) {
    Map<NoIdioma, Ultima> ultimas = new LinkedHashMap<>();
    for (TurmaEmAula t : turmas.visiveis(TipoDeRelatorio.Exigida.FREQUENCIA, c.quem()))
      for (Passagem p : t.passagens())
        if (c.tocaOPeriodo(p.inicio(), p.fim())) {
          Ultima u = new Ultima(t, p);
          ultimas.merge(
              new NoIdioma(p.alunoId(), t.idiomaId()), u, (a, b) -> b.depoisDe(a) ? b : a);
        }
    Map<Long, Map<Long, Totais>> contas = aulas.porAluno(c.de(), c.ate());
    List<Linha> linhas = new ArrayList<>();
    ultimas.forEach((x, u) -> {
      LocalDate fim = u.passagem.fim();
      TurmaEmAula.LivroEmAula livro = fim == null ? u.turma.livro() : u.turma.livroEm(fim);
      TurmaNoLivro t = c.livro(u.turma.id(), livro.ciclo());
      if (t == null || !c.procurado(x.alunoId)) return;
      Totais f = contas.getOrDefault(x.alunoId, Map.of()).getOrDefault(x.idiomaId, Totais.NENHUM);
      String alerta = f.alerta() ? "frequencia.baixa" : null;
      if (!c.faixa(f.percentual()) || !c.situacao(alerta)) return;
      Linha l =
          Partes.aluno(c.aluno(x.alunoId))
              .com("turma", t.turma())
              .com("idioma", t.idioma())
              .com("professor", t.professor());
      linhas.add(contar(l, f.presencas(), f.faltas(), f.justificadas()).com("alerta", alerta));
    });
    linhas.sort(Comparator.comparing(l -> l.texto("aluno"), Contas.alfabetica()));
    return new Tabela(
        Tabela.juntar(
            Partes.ALUNO,
            Tabela.textos("turma", "idioma", "professor"),
            PRESENCAS,
            Tabela.chaves("alerta")),
        linhas,
        Stream.concat(
                resumo(linhas),
                Stream.of(
                    Tabela.total("em_alerta", Tabela.contar(linhas, "alerta", "frequencia.baixa"))))
            .toList());
  }

  /** Uma linha por livro da turma. */
  Tabela porTurma(Consulta c) {
    Map<TurmaNoLivro, List<AulaDada>> grupos = new HashMap<>();
    for (AulaDada a : aulas.dadas(c.de(), c.ate())) {
      TurmaNoLivro t = c.livro(a.turmaId(), a.ciclo());
      if (t != null) grupos.computeIfAbsent(t, k -> new ArrayList<>()).add(a);
    }
    List<Linha> linhas = new ArrayList<>();
    grupos.forEach((t, l) -> {
      long presencas = l.stream().mapToLong(AulaDada::presencas).sum();
      long faltas = l.stream().mapToLong(AulaDada::faltas).sum();
      long justificadas = l.stream().mapToLong(AulaDada::justificadas).sum();
      if (c.faixa(Contas.parte(presencas, presencas + faltas)))
        linhas.add(
            contar(Partes.doLivro(t).com("aulas", l.size()), presencas, faltas, justificadas));
    });
    linhas.sort(
        Comparator.comparing((Linha l) -> l.texto("turma"), Contas.alfabetica())
            .thenComparing(l -> l.texto("livro")));
    return new Tabela(
        Tabela.juntar(Partes.DO_LIVRO, Tabela.numeros("aulas"), PRESENCAS),
        linhas,
        Stream.concat(
                Stream.of(Tabela.total("aulas", Tabela.soma(linhas, "aulas"))), resumo(linhas))
            .toList());
  }

  Tabela faltas(Consulta c) {
    Map<Long, TurmaEmAula> dados =
        turmas.visiveis(TipoDeRelatorio.Exigida.FREQUENCIA, c.quem()).stream()
            .collect(Collectors.toMap(TurmaEmAula::id, Function.identity()));
    List<Linha> linhas = new ArrayList<>();
    for (Falta f : aulas.faltas(c.de(), c.ate())) {
      TurmaNoLivro t = c.livro(f.turmaId(), f.ciclo());
      String situacao = "presenca." + f.situacao();
      if (t == null || !c.procurado(f.alunoId()) || !c.situacao(situacao)) continue;
      AlunoResumo a = c.aluno(f.alunoId());
      linhas.add(
          Partes.aluno(a)
              .com("data", f.data())
              .com("turma", t.turma())
              .com("idioma", t.idioma())
              .com("professor", c.nome(dados.get(t.turmaId()).quemDeu(f.data())))
              .com("situacao", situacao)
              .com("justificativa", f.justificativa().isEmpty() ? null : f.justificativa()));
    }
    linhas.sort(
        Comparator.comparing((Linha l) -> (LocalDate) l.get("data"))
            .reversed()
            .thenComparing(l -> l.texto("aluno"), Contas.alfabetica()));
    return new Tabela(
        Tabela.juntar(
            Tabela.datas("data"),
            Partes.ALUNO,
            Tabela.textos("turma", "idioma", "professor"),
            Tabela.chaves("situacao"),
            Tabela.textos("justificativa")),
        linhas,
        List.of(
            Tabela.total("faltas", Tabela.contar(linhas, "situacao", "presenca.AUSENTE")),
            Tabela.total("justificadas", Tabela.contar(linhas, "situacao", "presenca.JUSTIFICADO")),
            Tabela.total("repostas", Tabela.contar(linhas, "situacao", "presenca.REPOSTA")),
            Tabela.total("alunos", Tabela.distintos(linhas, "codigo"))));
  }
}
