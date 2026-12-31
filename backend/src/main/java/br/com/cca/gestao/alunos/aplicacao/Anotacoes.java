package br.com.cca.gestao.alunos.aplicacao;

import br.com.cca.gestao.alunos.dominio.Aluno;
import br.com.cca.gestao.alunos.dominio.Anotacao;
import br.com.cca.gestao.alunos.infra.AnotacaoRepository;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.equipe.aplicacao.Pessoa;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Só quem escreveu altera o texto; excluir, também quem escreve sobre todos os alunos. */
@Service
@Transactional
public class Anotacoes {
  private static final int MAXIMO = 1000;

  public record Vista(
      long id,
      String texto,
      String por,
      Instant em,
      Instant editadaEm,
      boolean podeEditar,
      boolean podeExcluir) {}

  public record Lista(boolean podeEscrever, List<Vista> lista) {}

  private final AnotacaoRepository anotacoes;
  private final Alunos alunos;
  private final Equipe equipe;

  Anotacoes(AnotacaoRepository anotacoes, Alunos alunos, Equipe equipe) {
    this.anotacoes = anotacoes;
    this.alunos = alunos;
    this.equipe = equipe;
  }

  @Transactional(readOnly = true)
  public Lista listar(long alunoId, UsuarioAtual quem) {
    return montar(alunos.visivel(alunoId, quem), quem);
  }

  public Lista criar(long alunoId, String texto, UsuarioAtual quem) {
    Aluno a = paraEscrever(alunoId, quem);
    anotacoes.saveAndFlush(new Anotacao(alunoId, quem.colaboradorId(), conferir(texto)));
    return montar(a, quem);
  }

  public Lista alterar(long alunoId, long id, String texto, UsuarioAtual quem) {
    Aluno a = paraEscrever(alunoId, quem);
    Anotacao x = achar(alunoId, id);
    if (!altera(x, quem)) throw new Falha(403, "sem_permissao");
    x.mudar(conferir(texto));
    anotacoes.flush();
    return montar(a, quem);
  }

  public Lista excluir(long alunoId, long id, UsuarioAtual quem) {
    Aluno a = paraEscrever(alunoId, quem);
    Anotacao x = achar(alunoId, id);
    if (!daPessoa(x, quem) && alcance(quem) != Alcance.TODOS) throw new Falha(403, "sem_permissao");
    anotacoes.delete(x);
    anotacoes.flush();
    return montar(a, quem);
  }

  private Aluno paraEscrever(long alunoId, UsuarioAtual quem) {
    Aluno a = alunos.visivel(alunoId, quem);
    if (a.anonimizado()) throw new Falha(409, "anonimizado");
    return a;
  }

  private Anotacao achar(long alunoId, long id) {
    return anotacoes.findByIdAndAlunoId(id, alunoId).orElseThrow(Falha::naoEncontrado);
  }

  private static String conferir(String texto) {
    String t = texto.strip();
    Falha.exigir(!t.isEmpty() && t.length() <= MAXIMO);
    return t;
  }

  private static boolean daPessoa(Anotacao x, UsuarioAtual quem) {
    return x.autorId() == quem.colaboradorId();
  }

  /** O texto é de quem escreveu. Só o administrador altera o dos outros (D128). */
  private static boolean altera(Anotacao x, UsuarioAtual quem) {
    return daPessoa(x, quem) || quem.cargo() == Cargo.ADMINISTRADOR;
  }

  private static Alcance alcance(UsuarioAtual quem) {
    return quem.permissoes().get("anotacoes:escrever");
  }

  private Lista montar(Aluno a, UsuarioAtual quem) {
    boolean escreve = alcance(quem) != null && !a.anonimizado();
    return new Lista(
        escreve,
        anotacoes.findByAlunoIdOrderByEmDescIdDesc(a.id()).stream()
            .map(x ->
                new Vista(
                    x.id(),
                    x.texto(),
                    equipe.achar(x.autorId()).map(Pessoa::nome).orElse(""),
                    x.em(),
                    x.editadaEm(),
                    escreve && altera(x, quem),
                    escreve && (daPessoa(x, quem) || alcance(quem) == Alcance.TODOS)))
            .toList());
  }
}
