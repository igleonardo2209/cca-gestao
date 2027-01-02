package br.com.cca.gestao.clube.aplicacao;

import static br.com.cca.gestao.clube.aplicacao.LeituraDoClube.MARCAR;

import br.com.cca.gestao.catalogo.aplicacao.UsoDosIdiomas;
import br.com.cca.gestao.clube.dominio.Encontro;
import br.com.cca.gestao.clube.dominio.PresencaNoClube;
import br.com.cca.gestao.clube.infra.EncontroRepository;
import br.com.cca.gestao.clube.infra.PresencaNoClubeRepository;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.equipe.aplicacao.Professor;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Marcar encontros e a presença neles. */
@Service
@Transactional
public class Encontros implements UsoDosIdiomas {
  /** O que a tela envia. */
  public record Enviado(
      LocalDate data, String inicio, String fim, String tema, String idioma, long professorId) {}

  private final EncontroRepository encontros;
  private final PresencaNoClubeRepository presencas;
  private final LeituraDoClube leitura;
  private final Equipe equipe;
  private final Fila fila;

  Encontros(
      EncontroRepository encontros,
      PresencaNoClubeRepository presencas,
      LeituraDoClube leitura,
      Equipe equipe,
      Fila fila) {
    this.encontros = encontros;
    this.presencas = presencas;
    this.leitura = leitura;
    this.equipe = equipe;
    this.fila = fila;
  }

  public void criar(Enviado novo, UsuarioAtual quem) {
    fila.entrar();
    encontros.saveAndFlush(new Encontro(conferir(novo, null, quem), quem.nome()));
  }

  public void alterar(long id, Enviado novo, UsuarioAtual quem) {
    fila.entrar();
    Encontro e = leitura.achar(id, MARCAR, quem);
    e.mudar(conferir(novo, e, quem));
    encontros.flush();
  }

  /** As presenças saem junto, e com elas os pontos. */
  public void excluir(long id, UsuarioAtual quem) {
    fila.entrar();
    encontros.delete(leitura.achar(id, MARCAR, quem));
    encontros.flush();
  }

  /**
   * Um aluno por vez: duas pessoas podem marcar o mesmo encontro sem apagar o trabalho da outra.
   *
   * @param venceu {@code null} tira o aluno do encontro
   */
  public void marcar(long id, long alunoId, Boolean venceu, UsuarioAtual quem) {
    fila.entrar();
    Encontro e = leitura.achar(id, MARCAR, quem);
    if (e.dados().data().isAfter(Datas.hoje())) throw new Falha(409, "encontro_futuro");
    List<PresencaNoClube> marcadas = presencas.findByEncontroIdOrderById(id);
    PresencaNoClube atual =
        marcadas.stream().filter(p -> p.alunoId() == alunoId).findFirst().orElse(null);
    Long turma = atual == null ? leitura.turmaDe(e, alunoId) : (Long) atual.turmaId();
    if (turma == null) throw Falha.naoEncontrado();
    boolean ninguem = marcadas.isEmpty();
    if (venceu == null) {
      if (atual == null) return;
      presencas.delete(atual);
      ninguem = marcadas.size() == 1;
    } else {
      if (atual != null && atual.venceu() == venceu) return;
      if (atual == null) presencas.save(new PresencaNoClube(e, alunoId, turma, venceu));
      else atual.mudar(venceu);
      ninguem = false;
    }
    // Mudar o valor no Champions não muda o que já foi lançado.
    e.pontuar(ninguem ? null : e.registrado() ? e.pontos() : leitura.valores(), quem.nome());
    presencas.flush();
  }

  private Encontro.Dados conferir(Enviado x, Encontro atual, UsuarioAtual quem) {
    Encontro.Dados antes = atual == null ? null : atual.dados();
    Professor p = equipe.professor(x.professorId).orElseThrow(Falha::invalido);
    Falha.exigir(p.idiomas().contains(x.idioma));
    Falha.exigir(p.ativo() || (antes != null && antes.professorId() == p.id()));
    long idioma =
        leitura.idiomas().entrySet().stream()
            .filter(i -> i.getValue().equals(x.idioma))
            .map(Map.Entry::getKey)
            .findFirst()
            .orElseThrow(Falha::invalido);
    Encontro.Dados d =
        new Encontro.Dados(x.data, x.inicio, x.fim, x.tema.strip(), idioma, x.professorId);
    Falha.exigir(d.fim().compareTo(d.inicio()) > 0 && d.tema().length() <= 80);
    if (!LeituraDoClube.alcanca(MARCAR, d.professorId(), quem))
      throw new Falha(403, "sem_permissao");
    // Com a presença salva, os alunos são daquele idioma e os pontos já estão no Champions.
    if (atual != null
        && atual.registrado()
        && (idioma != antes.idiomaId() || d.data().isAfter(Datas.hoje())))
      throw new Falha(409, "encontro_com_presenca");
    if (encontros.findByProfessorIdAndData(d.professorId(), d.data()).stream()
        .anyMatch(e -> e != atual && e.dados().sobrepoe(d)))
      throw new Falha(409, "encontro_repetido");
    return d;
  }

  @Override
  @Transactional(readOnly = true)
  public boolean idiomaCitado(String nome) {
    return leitura.idiomas().entrySet().stream()
        .anyMatch(i -> i.getValue().equals(nome) && encontros.existsByIdiomaId(i.getKey()));
  }
}
