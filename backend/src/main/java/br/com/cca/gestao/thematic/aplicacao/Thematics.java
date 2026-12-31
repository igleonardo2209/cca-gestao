package br.com.cca.gestao.thematic.aplicacao;

import br.com.cca.gestao.avaliacoes.aplicacao.NotasDaThematic;
import br.com.cca.gestao.avaliacoes.aplicacao.NotasDaThematic.Unidade;
import br.com.cca.gestao.calendario.aplicacao.Agenda;
import br.com.cca.gestao.calendario.aplicacao.Agendas;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Decimais;
import br.com.cca.gestao.thematic.dominio.Criterios;
import br.com.cca.gestao.thematic.dominio.Thematic;
import br.com.cca.gestao.thematic.infra.ThematicRepository;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Marcar os dias e lançar os quatro critérios. */
@Service
@Transactional
public class Thematics {
  private static final int MAX_TEMA = 80;

  public record Item(long turmaId, LocalDate data) {}

  /**
   * @param anterior o que a tela mostrava: se outra pessoa mudou antes, a gravação é recusada
   */
  public record NotaEnviada(long alunoId, List<BigDecimal> anterior, List<BigDecimal> valores) {}

  private final ThematicRepository thematics;
  private final LeituraDasThematics leitura;
  private final NotasDaThematic notas;
  private final Agendas agendas;
  private final Fila fila;

  Thematics(
      ThematicRepository thematics,
      LeituraDasThematics leitura,
      NotasDaThematic notas,
      Agendas agendas,
      Fila fila) {
    this.thematics = thematics;
    this.leitura = leitura;
    this.notas = notas;
    this.agendas = agendas;
    this.fila = fila;
  }

  /** Uma para cada turma e dia: ou todas são marcadas, ou nenhuma. */
  public void marcar(String tema, List<String> provas, List<Item> itens, UsuarioAtual quem) {
    fila.entrar();
    String limpo = tema(tema);
    Falha.exigir(!itens.isEmpty() && Set.copyOf(itens).size() == itens.size());
    TurmaEmAula primeira = null;
    for (Item i : itens) {
      TurmaEmAula t = leitura.turma(i.turmaId, quem);
      if (!LeituraDasThematics.marca(t, quem)) throw new Falha(403, "sem_permissao");
      conferirDia(t, i.data);
      if (primeira == null) primeira = t;
    }
    // Turmas diferentes podem estar em livros diferentes: a unidade é escolhida em cada uma.
    Falha.exigir(itens.size() == 1 || provas.isEmpty());
    List<String> escolhidas =
        nomes(unidades(leitura.livroEm(primeira, itens.getFirst().data), provas));
    for (Item i : itens)
      thematics.save(
          new Thematic(i.turmaId, new Thematic.Dados(i.data, limpo, escolhidas), quem.nome()));
    thematics.flush();
  }

  public void editar(long id, Thematic.Dados d, UsuarioAtual quem) {
    fila.entrar();
    Thematic x = leitura.achar(id, quem);
    TurmaEmAula t = paraMarcar(x, quem);
    Thematic.Dados antes = x.dados();
    String tema = tema(d.tema());
    if (!d.data().equals(antes.data())) conferirDia(t, d.data());
    TurmaNoLivro livro = x.temNotas() ? leitura.livroDe(x, t) : leitura.livroEm(t, d.data());
    List<Unidade> novas = unidades(livro, d.provas());
    if (x.temNotas()) {
      notas.exigirAberto(livro, quem);
      // Os critérios foram dados sobre um total: outro total não caberia neles.
      if (d.data().isAfter(Datas.hoje())
          || novas.isEmpty()
          || !Decimais.iguais(
              novas.getFirst().pontos(), unidades(livro, antes.provas()).getFirst().pontos()))
        throw new Falha(409, "thematic_com_notas");
    }
    x.mudar(new Thematic.Dados(d.data(), tema, nomes(novas)));
    if (x.temNotas()) levar(x, livro, novas.getFirst().pontos(), quem);
    thematics.flush();
  }

  public void excluir(long id, UsuarioAtual quem) {
    fila.entrar();
    Thematic x = leitura.achar(id, quem);
    paraMarcar(x, quem);
    if (x.temNotas()) throw new Falha(409, "thematic_com_notas");
    thematics.delete(x);
    thematics.flush();
  }

  public void lancar(long id, List<NotaEnviada> enviadas, UsuarioAtual quem) {
    fila.entrar();
    Thematic x = leitura.achar(id, quem);
    TurmaNoLivro livro = leitura.livroDe(x, leitura.turma(x.turmaId(), quem));
    notas.exigirAberto(livro, quem);
    Thematic.Dados d = x.dados();
    // Unidade que o livro deixou de ter não recebe nota.
    List<Unidade> unidades =
        LeituraDasThematics.escolhidas(leitura.unidades(livro, null), d.provas());
    if (unidades.isEmpty()) throw new Falha(409, "thematic_sem_unidade");
    mesmosPontos(unidades);
    if (d.data().isAfter(Datas.hoje()))
      throw new Falha(409, "avaliacao_futura", Map.of("nome", Thematic.nomeNaNota(d.tema())));
    BigDecimal pontos = unidades.getFirst().pontos();
    Set<Long> daTurma = new HashSet<>(livro.alunos());
    Map<Long, Criterios> novas = new HashMap<>(x.notas());
    for (NotaEnviada n : enviadas) {
      Criterios atual = novas.get(n.alunoId);
      if (!daTurma.contains(n.alunoId) || !igual(atual, n.anterior))
        throw new Falha(409, "conflito");
      if (n.valores == null) novas.remove(n.alunoId);
      else novas.put(n.alunoId, Criterios.de(n.valores, pontos));
    }
    if (nomes(unidades).size() != d.provas().size())
      x.mudar(new Thematic.Dados(d.data(), d.tema(), nomes(unidades)));
    x.anotar(novas, livro.ciclo(), leitura.valorDaApresentacao());
    levar(x, livro, pontos, quem);
    thematics.flush();
  }

  private static boolean igual(Criterios atual, List<BigDecimal> anterior) {
    if (atual == null || anterior == null) return atual == null && anterior == null;
    List<BigDecimal> l = atual.lista();
    if (l.size() != anterior.size()) return false;
    for (int i = 0; i < l.size(); i++)
      if (!Decimais.iguais(l.get(i), anterior.get(i))) return false;
    return true;
  }

  private void levar(Thematic x, TurmaNoLivro livro, BigDecimal pontos, UsuarioAtual quem) {
    Thematic.Dados d = x.dados();
    notas.levar(
        livro,
        new NotasDaThematic.Lancada(
            x.id(),
            Thematic.nomeNaNota(d.tema()),
            d.data(),
            d.provas(),
            x.notas().entrySet().stream()
                .collect(Collectors.toMap(Map.Entry::getKey, n -> n.getValue().soma(pontos)))),
        quem);
  }

  private TurmaEmAula paraMarcar(Thematic x, UsuarioAtual quem) {
    TurmaEmAula t = leitura.turma(x.turmaId(), quem);
    if (!LeituraDasThematics.marca(t, quem)) throw new Falha(403, "sem_permissao");
    return t;
  }

  private static String tema(String tema) {
    Falha.exigir(tema.strip().length() <= MAX_TEMA);
    return tema.strip();
  }

  private void conferirDia(TurmaEmAula t, LocalDate data) {
    Agenda agenda = agendas.entre(data, data);
    Falha.exigir(agenda.letivo(data));
    if (agenda.semAula(t.id(), data))
      throw new Falha(409, "thematic_sem_aula", Map.of("turma", t.nome()));
    if (thematics.existsByTurmaIdAndData(t.id(), data))
      throw new Falha(409, "thematic_repetida", Map.of("turma", t.nome()));
  }

  private List<Unidade> unidades(TurmaNoLivro livro, List<String> provas) {
    List<Unidade> l = LeituraDasThematics.escolhidas(leitura.unidades(livro, null), provas);
    Falha.exigir(l.size() == Set.copyOf(provas).size());
    mesmosPontos(l);
    return l;
  }

  /** Uma nota só vale igual em todas as unidades se todas derem os mesmos pontos. */
  private static void mesmosPontos(List<Unidade> l) {
    if (l.stream().anyMatch(u -> !Decimais.iguais(u.pontos(), l.getFirst().pontos())))
      throw new Falha(409, "thematic_pontos_diferentes");
  }

  private static List<String> nomes(List<Unidade> l) {
    return l.stream().map(Unidade::prova).toList();
  }
}
