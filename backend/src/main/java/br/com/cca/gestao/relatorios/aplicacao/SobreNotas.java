package br.com.cca.gestao.relatorios.aplicacao;

import br.com.cca.gestao.avaliacoes.aplicacao.NotasNosRelatorios;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasNosRelatorios.LivroAvaliado;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasNosRelatorios.NaProva;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasNosRelatorios.NoLivro;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasNosRelatorios.NotaLancada;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasNosRelatorios.ResultadoFinal;
import br.com.cca.gestao.avaliacoes.aplicacao.Riscos;
import br.com.cca.gestao.avaliacoes.aplicacao.Riscos.EmRisco;
import br.com.cca.gestao.relatorios.aplicacao.Tabela.Linha;
import br.com.cca.gestao.relatorios.aplicacao.Tabela.Total;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

@Component
class SobreNotas {
  private static final String EM_RECUPERACAO = "EM_RECUPERACAO";

  private final NotasNosRelatorios notas;
  private final Riscos riscos;

  SobreNotas(NotasNosRelatorios notas, Riscos riscos) {
    this.notas = notas;
    this.riscos = riscos;
  }

  Tabela lancadas(Consulta c) {
    record ComLinha(NotaLancada nota, String aluno, Linha linha) {}
    List<ComLinha> l = new ArrayList<>();
    for (NotaLancada n : notas.lancadas(c.livros())) {
      double aproveitamento = n.nota().doubleValue() * 100 / n.maximo().doubleValue();
      if (!c.procurado(n.alunoId()) || !c.noPeriodo(n.data()) || !c.faixa(aproveitamento)) continue;
      Linha linha =
          Partes.aluno(c.aluno(n.alunoId()))
              .com("turma", n.turma().turma())
              .com("livro", n.turma().livro())
              .com("professor", c.nome(n.professorId()))
              .com("unidades", n.unidades())
              .com("avaliacao", n.avaliacao())
              .com("data", n.data())
              .com("original", n.original())
              .com("recuperacoes", n.recuperacoes())
              .com("nota", n.nota())
              .com("maximo", n.maximo())
              .com("aproveitamento", aproveitamento);
      l.add(new ComLinha(n, linha.texto("aluno"), linha));
    }
    Comparator<String> alfabetica = Contas.alfabetica();
    l.sort(
        Comparator.comparing((ComLinha x) -> x.nota.turma().turma(), alfabetica)
            .thenComparing(x -> x.nota.turma().ciclo())
            .thenComparing(x -> x.aluno, alfabetica)
            .thenComparing(x -> x.nota.alunoId())
            .thenComparing(x -> Integer.valueOf(x.nota.unidades().split("-")[0])));
    List<Linha> linhas = l.stream().map(ComLinha::linha).toList();
    return new Tabela(
        Tabela.juntar(
            Partes.ALUNO,
            Tabela.textos("turma", "livro", "professor", "unidades", "avaliacao"),
            Tabela.datas("data"),
            Tabela.numeros("original", "recuperacoes", "nota", "maximo"),
            Tabela.percentual("aproveitamento")),
        linhas,
        List.of(
            Tabela.total("notas", linhas.size()),
            Tabela.percentual(
                "aproveitamento",
                Contas.media(
                    linhas.stream()
                        .map(x -> BigDecimal.valueOf((double) x.get("aproveitamento")))
                        .toList()))));
  }

  private static String situacao(NoLivro a) {
    return "notas." + a.situacao();
  }

  Tabela mediasDosAlunos(Consulta c) {
    List<Linha> linhas = new ArrayList<>();
    for (LivroAvaliado x : notas.medias(c.livros()))
      for (NoLivro a : x.alunos())
        if (c.procurado(a.alunoId()) && c.faixa(a.media()) && c.situacao(situacao(a)))
          linhas.add(
              Partes.aluno(c.aluno(a.alunoId()))
                  .com(Partes.doLivro(x.turma()))
                  .com("provas", a.provas().stream().filter(NaProva::completa).count())
                  .com("media", a.media())
                  .com("minima", x.minima())
                  .com("situacao", situacao(a)));
    linhas.sort(Comparator.comparing(l -> l.texto("aluno"), Contas.alfabetica()));
    return new Tabela(
        Tabela.juntar(
            Partes.ALUNO,
            Partes.DO_LIVRO,
            Tabela.numeros("provas", "media", "minima"),
            Tabela.chaves("situacao")),
        linhas,
        List.of(
            Tabela.total(
                "media",
                Contas.media(
                    linhas.stream()
                        .map(l -> (BigDecimal) l.get("media"))
                        .filter(Objects::nonNull)
                        .toList())),
            Tabela.total(
                "em_recuperacao", Tabela.contar(linhas, "situacao", "notas." + EM_RECUPERACAO))));
  }

  Tabela mediasDasTurmas(Consulta c) {
    List<Linha> linhas = new ArrayList<>();
    for (LivroAvaliado x : notas.medias(c.livros())) {
      List<BigDecimal> medias = mediasDe(x.alunos());
      BigDecimal media = Contas.media(medias);
      if (!c.faixa(media)) continue;
      linhas.add(
          Partes.doLivro(x.turma())
              .com("alunos", x.alunos().size())
              .com("com_media", medias.size())
              .com("media", media)
              .com("menor", medias.stream().min(Comparator.naturalOrder()).orElse(null))
              .com("maior", medias.stream().max(Comparator.naturalOrder()).orElse(null))
              .com("em_recuperacao", emRecuperacao(x.alunos())));
    }
    return new Tabela(
        Tabela.juntar(
            Partes.DO_LIVRO,
            Tabela.numeros("alunos", "com_media", "media", "menor", "maior", "em_recuperacao")),
        linhas,
        List.of(
            Tabela.total("turmas", Tabela.distintos(linhas, "turma")),
            Tabela.total("em_recuperacao", Tabela.soma(linhas, "em_recuperacao"))));
  }

  static List<BigDecimal> mediasDe(List<NoLivro> alunos) {
    return alunos.stream().map(NoLivro::media).filter(Objects::nonNull).toList();
  }

  static long emRecuperacao(List<NoLivro> alunos) {
    return alunos.stream().filter(a -> a.situacao().equals(EM_RECUPERACAO)).count();
  }

  /** Quem está em recuperação e quem já fez alguma, por prova. */
  Tabela recuperacoes(Consulta c) {
    List<Linha> linhas = new ArrayList<>();
    for (LivroAvaliado x : notas.medias(c.livros()))
      for (NoLivro a : x.alunos())
        if (c.procurado(a.alunoId()))
          for (NaProva p : a.provas()) {
            String situacao = "notas." + p.situacao();
            boolean entra = p.recuperacoes() > 0 || p.situacao().equals("RECUPERACAO");
            if (entra && c.situacao(situacao))
              linhas.add(
                  Partes.aluno(c.aluno(a.alunoId()))
                      .com(Partes.doLivro(x.turma()))
                      .com("unidades", p.unidades())
                      .com("total", p.total())
                      .com("minima", x.minima())
                      .com("abaixo", p.abaixo().isEmpty() ? null : String.join(", ", p.abaixo()))
                      .com("recuperacoes", p.recuperacoes())
                      .com("situacao", situacao));
          }
    return new Tabela(
        Tabela.juntar(
            Partes.ALUNO,
            Partes.DO_LIVRO,
            Tabela.textos("unidades"),
            Tabela.numeros("total", "minima"),
            Tabela.textos("abaixo"),
            Tabela.numeros("recuperacoes"),
            Tabela.chaves("situacao")),
        linhas,
        List.of(
            Tabela.total("em_recuperacao", Tabela.contar(linhas, "situacao", "notas.RECUPERACAO")),
            Tabela.total("recuperacoes", Tabela.soma(linhas, "recuperacoes")),
            Tabela.total("alunos", Tabela.distintos(linhas, "codigo"))));
  }

  static List<Total> resumoFinal(long aprovados, long reprovados) {
    return List.of(
        Tabela.total("aprovados", aprovados),
        Tabela.total("reprovados", reprovados),
        Tabela.percentual("aprovacao", Contas.parte(aprovados, aprovados + reprovados)));
  }

  /** O livro, o professor e a média são os do dia da confirmação. */
  Tabela aprovacao(Consulta c) {
    List<Linha> linhas = new ArrayList<>();
    for (ResultadoFinal r : notas.finais()) {
      TurmaNoLivro t = c.livro(r.turmaId(), r.ciclo());
      String situacao = "fechamento." + r.resultado();
      if (t == null || !c.ano(r.ano()) || !c.procurado(r.alunoId())) continue;
      if (!c.faixa(r.media()) || !c.situacao(situacao)) continue;
      linhas.add(
          Partes.aluno(c.aluno(r.alunoId()))
              .com("ano", Integer.toString(r.ano()))
              .com("turma", t.turma())
              .com("idioma", r.idioma())
              .com("livro", r.livro())
              .com("professor", r.professor())
              .com("media", r.media())
              .com("frequencia", Contas.parte(r.presencas(), r.presencas() + r.faltas()))
              .com("situacao", situacao));
    }
    linhas.sort(
        Comparator.comparing((Linha l) -> l.texto("ano"))
            .reversed()
            .thenComparing(l -> l.texto("aluno"), Contas.alfabetica()));
    return new Tabela(
        Tabela.juntar(
            Tabela.textos("ano"),
            Partes.ALUNO,
            Partes.DO_LIVRO,
            Tabela.numeros("media"),
            Tabela.percentual("frequencia"),
            Tabela.chaves("situacao")),
        linhas,
        resumoFinal(
            Tabela.contar(linhas, "situacao", "fechamento.APROVADO"),
            Tabela.contar(linhas, "situacao", "fechamento.REPROVADO")));
  }

  Tabela riscos(Consulta c) {
    List<Linha> linhas = new ArrayList<>();
    for (EmRisco x : riscos.das(c.atuais(true), c.quem())) {
      List<String> motivos = x.motivos().stream().map(m -> "riscos." + m.name()).toList();
      if (!c.procurado(x.aluno().id()) || motivos.stream().noneMatch(c::situacao)) continue;
      linhas.add(
          Partes.aluno(x.aluno())
              .com("turma", x.turma().turma())
              .com("idioma", x.turma().idioma())
              .com("professor", x.turma().professor())
              .com("media", x.media())
              .com("frequencia", x.frequencia())
              .com("motivos", motivos.stream().collect(Collectors.joining("|"))));
    }
    return new Tabela(
        Tabela.juntar(
            Partes.ALUNO,
            Tabela.textos("turma", "idioma", "professor"),
            Tabela.numeros("media"),
            Tabela.percentual("frequencia"),
            Tabela.chaves("motivos")),
        linhas,
        List.of(Tabela.total("alunos", Tabela.distintos(linhas, "codigo"))));
  }
}
