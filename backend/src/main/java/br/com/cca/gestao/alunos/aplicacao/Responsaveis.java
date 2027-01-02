package br.com.cca.gestao.alunos.aplicacao;

import br.com.cca.gestao.alunos.dominio.Aluno;
import br.com.cca.gestao.alunos.dominio.Parentesco;
import br.com.cca.gestao.alunos.dominio.Responsavel;
import br.com.cca.gestao.alunos.infra.AlunoRepository;
import br.com.cca.gestao.alunos.infra.ResponsavelRepository;
import br.com.cca.gestao.compartilhado.auditoria.Consultas;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.valor.Contatos;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Endereco;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class Responsaveis {
  public record AlunoDele(long id, String codigo, String nome, Parentesco parentesco) {}

  public record Completo(
      long id,
      String nome,
      String telefone,
      String email,
      Endereco endereco,
      boolean anonimizado,
      List<AlunoDele> alunos) {
    @Override
    public String toString() {
      return "Completo[" + id + "]";
    }
  }

  private final ResponsavelRepository responsaveis;
  private final AlunoRepository alunos;
  private final Consultas consultas;
  private final Fila fila;

  Responsaveis(
      ResponsavelRepository responsaveis, AlunoRepository alunos, Consultas consultas, Fila fila) {
    this.fila = fila;
    this.responsaveis = responsaveis;
    this.alunos = alunos;
    this.consultas = consultas;
  }

  @Transactional(readOnly = true)
  public List<Completo> listar() {
    List<Aluno> todos = alunos.findAllByOrderById();
    return responsaveis.findAllByOrderById().stream().map(r -> montar(r, todos)).toList();
  }

  public Completo ver(long id) {
    Responsavel r = achar(id);
    consultas.registrar(r.registro());
    return montar(r, alunos.doResponsavel(id));
  }

  public Completo alterar(long id, String nome, String telefone, String email, Endereco endereco) {
    fila.entrar();
    Responsavel r = achar(id);
    if (r.anonimizado()) throw new Falha(409, "anonimizado");
    String n = Contatos.nome(nome);
    String t = Contatos.digitos(telefone);
    String e = email.strip();
    Falha.exigir(!n.isEmpty() && Contatos.telefoneValido(t) && Contatos.emailValido(e));
    Falha.exigir(endereco.limpo().cepValido());
    List<Aluno> dele = alunos.doResponsavel(id);
    if (t.isEmpty() && dele.stream().anyMatch(a -> respondePorMenor(a, id)))
      throw new Falha(409, "responsavel_obrigatorio");
    r.mudar(n, t, e, endereco.limpo());
    responsaveis.flush();
    return montar(r, dele);
  }

  private static boolean respondePorMenor(Aluno a, long id) {
    Aluno.Dados d = a.dados();
    return d.nascimento() != null
        && Datas.idade(d.nascimento()) < 18
        && d.responsaveis().stream().anyMatch(v -> v.principal() && v.responsavelId() == id);
  }

  private Responsavel achar(long id) {
    return responsaveis.findById(id).orElseThrow(Falha::naoEncontrado);
  }

  private static Completo montar(Responsavel r, List<Aluno> alunos) {
    return new Completo(
        r.id(),
        r.nome(),
        r.telefone(),
        r.email(),
        r.endereco(),
        r.anonimizado(),
        alunos.stream()
            .flatMap(a ->
                a.dados().responsaveis().stream()
                    .filter(v -> v.responsavelId() == r.id())
                    .map(v -> new AlunoDele(a.id(), a.codigo(), a.nome(), v.parentesco())))
            .toList());
  }
}
