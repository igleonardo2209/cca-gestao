package br.com.cca.gestao.relatorios.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.relatorios.aplicacao.Tabela.Coluna;
import br.com.cca.gestao.relatorios.aplicacao.Tabela.Linha;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.util.List;

/** Colunas que se repetem em vários relatórios. */
final class Partes {
  static final List<Coluna> ALUNO = Tabela.textos("codigo", "aluno");
  static final List<Coluna> DO_LIVRO = Tabela.textos("turma", "idioma", "livro", "professor");
  static final List<Coluna> PROFESSOR = Tabela.textos("codigo", "professor");

  private Partes() {}

  static Linha aluno(AlunoResumo a) {
    return new Linha().com("codigo", a.codigo()).com("aluno", a.nome());
  }

  static Linha doLivro(TurmaNoLivro t) {
    return new Linha()
        .com("turma", t.turma())
        .com("idioma", t.idioma())
        .com("livro", t.livro())
        .com("professor", t.professor());
  }
}
