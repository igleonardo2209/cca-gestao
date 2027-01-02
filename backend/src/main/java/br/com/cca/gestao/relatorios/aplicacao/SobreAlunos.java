package br.com.cca.gestao.relatorios.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.LivroDoAluno;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.NoCadastro;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasNosRelatorios;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasNosRelatorios.Andamento;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasNosRelatorios.ResultadoFinal;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.LivroResumo;
import br.com.cca.gestao.relatorios.aplicacao.Tabela.Linha;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro.NoLivro;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

@Component
class SobreAlunos {
  private record NoIdioma(long alunoId, long idiomaId) {}

  private record Chave(long turmaId, int ciclo, long alunoId) {}

  private final Catalogo catalogo;
  private final NotasNosRelatorios notas;

  SobreAlunos(Catalogo catalogo, NotasNosRelatorios notas) {
    this.catalogo = catalogo;
    this.notas = notas;
  }

  /** Uma linha por idioma do aluno. */
  Tabela cadastro(Consulta c) {
    Map<Long, LivroResumo> livros = catalogo.livros();
    Map<NoIdioma, TurmaNoLivro> onde = new HashMap<>();
    for (TurmaNoLivro t : c.atuais(false))
      if (t.emCurso()) t.alunos().forEach(id -> onde.put(new NoIdioma(id, t.idiomaId()), t));
    List<Linha> linhas = new ArrayList<>();
    for (NoCadastro a : c.cadastro()) {
      if (!c.procurado(a.aluno().id()) || !c.situacao("alunos." + a.situacao())) continue;
      for (LivroDoAluno x : a.livros()) {
        LivroResumo livro = livros.get(x.livroId());
        TurmaNoLivro t = onde.get(new NoIdioma(a.aluno().id(), x.idiomaId()));
        boolean serve =
            t != null
                ? c.passa(t)
                : !c.porTurma() && c.idioma(livro.idioma()) && c.nivel(livro.nivel());
        if (serve) linhas.add(noCadastro(a, livro, t));
      }
      // Sem idioma definido, só aparece quando nenhum filtro depende dele.
      if (a.livros().isEmpty() && !c.porIdioma()) linhas.add(noCadastro(a, null, null));
    }
    return new Tabela(
        Tabela.juntar(
            Partes.ALUNO,
            Tabela.chaves("situacao"),
            Tabela.textos("idioma", "livro", "nivel", "turma", "professor"),
            Tabela.datas("entrada")),
        linhas,
        List.of(Tabela.total("alunos", Tabela.distintos(linhas, "codigo"))));
  }

  private static Linha noCadastro(NoCadastro a, LivroResumo livro, TurmaNoLivro t) {
    return Partes.aluno(a.aluno())
        .com("situacao", "alunos." + a.situacao())
        .com("entrada", a.entrada())
        .com("idioma", livro == null ? null : livro.idioma())
        .com("livro", livro == null ? null : livro.nome())
        .com("nivel", livro == null ? null : livro.nivel())
        .com("turma", t == null ? null : t.turma())
        .com("professor", t == null ? null : t.professor());
  }

  /** Livros e turmas por onde cada aluno passou. */
  Tabela historico(Consulta c) {
    List<TurmaNoLivro> livros = c.livros();
    Andamento andamento = notas.andamento(livros);
    Map<Chave, ResultadoFinal> finais =
        notas.finais().stream()
            .collect(Collectors.toMap(r -> new Chave(r.turmaId(), r.ciclo(), r.alunoId()), r -> r));
    List<Linha> linhas = new ArrayList<>();
    for (TurmaNoLivro t : livros) {
      Map<Long, List<NoLivro>> passagens =
          t.passagens().stream().collect(Collectors.groupingBy(NoLivro::alunoId));
      passagens.forEach((id, suas) -> {
        if (c.procurado(id))
          linhas.add(
              passagem(
                  t,
                  c.aluno(id),
                  suas,
                  finais.get(new Chave(t.turmaId(), t.ciclo(), id)),
                  andamento));
      });
    }
    linhas.sort(
        Comparator.comparing((Linha l) -> l.texto("aluno"), Contas.alfabetica())
            .thenComparing(l -> l.texto("codigo"))
            .thenComparing(l -> (LocalDate) l.get("inicio")));
    return new Tabela(
        Tabela.juntar(
            Partes.ALUNO,
            Tabela.textos("idioma", "livro", "nivel", "turma", "professor"),
            Tabela.datas("inicio", "fim"),
            Tabela.numeros("media"),
            Tabela.percentual("frequencia"),
            Tabela.chaves("situacao")),
        linhas,
        List.of(Tabela.total("alunos", Tabela.distintos(linhas, "codigo"))));
  }

  private static Linha passagem(
      TurmaNoLivro t, AlunoResumo a, List<NoLivro> suas, ResultadoFinal fim, Andamento andamento) {
    NoLivro ultima = suas.getLast();
    return Partes.aluno(a)
        .com(Partes.doLivro(t))
        .com("nivel", t.nivel())
        .com("inicio", suas.getFirst().inicio())
        .com("fim", ultima.fim())
        .com("media", fim != null ? fim.media() : andamento.media(t, a.id()))
        .com("frequencia", andamento.frequencia(t, a.id()))
        .com("situacao", situacao(ultima, fim));
  }

  private static String situacao(NoLivro ultima, ResultadoFinal fim) {
    if (fim != null) return "fechamento." + fim.resultado();
    if (ultima.saida() != null) return "saidas." + ultima.saida();
    return ultima.fim() == null ? "alunos.EM_CURSO" : null;
  }
}
