package br.com.cca.gestao.turmas.aplicacao;

import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.catalogo.aplicacao.UsoDosIdiomas;
import br.com.cca.gestao.catalogo.aplicacao.UsoDosLivros;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.equipe.aplicacao.GuardaDaEquipe;
import br.com.cca.gestao.equipe.aplicacao.TurmasDoProfessor;
import br.com.cca.gestao.turmas.infra.SubstituicaoRepository;
import br.com.cca.gestao.turmas.infra.TurmaRepository;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Responde à equipe e ao catálogo o que eles precisam das turmas. */
@Component
@Transactional
class LigacaoComEquipeELivros
    implements GuardaDaEquipe, TurmasDoProfessor, UsoDosLivros, UsoDosIdiomas {
  private final TurmaRepository turmas;
  private final SubstituicaoRepository substituicoes;
  private final Catalogo catalogo;

  LigacaoComEquipeELivros(
      TurmaRepository turmas, SubstituicaoRepository substituicoes, Catalogo catalogo) {
    this.turmas = turmas;
    this.substituicoes = substituicoes;
    this.catalogo = catalogo;
  }

  private List<br.com.cca.gestao.turmas.dominio.Turma> ativas() {
    return turmas.findBySituacaoOrderById(br.com.cca.gestao.turmas.dominio.Turma.Situacao.ATIVA);
  }

  /**
   * Professor com turma ativa não sai nem deixa de dar o idioma dela. Com substituição marcada,
   * também não sai: a aula ficaria sem ninguém.
   */
  @Override
  public void conferir(Mudanca m, UsuarioAtual quem) {
    if (!m.professor()) return;
    var livros = catalogo.livros();
    List<String> presas =
        ativas().stream()
            .filter(t -> t.atual().professorId() == m.colaboradorId())
            .filter(
                t -> !m.ativo() || !m.idiomas().contains(livros.get(t.atual().livroId()).idioma()))
            .map(br.com.cca.gestao.turmas.dominio.Turma::nome)
            .toList();
    if (!presas.isEmpty())
      throw new Falha(409, "professor_com_turmas", Map.of("turmas", String.join(", ", presas)));
    if (!m.saiu()) return;
    var marcadas =
        substituicoes.findByFimGreaterThanEqualOrderById(Datas.hoje()).stream()
            .filter(s -> s.substitutoId() == m.colaboradorId())
            .map(s -> s.turmaId())
            .toList();
    List<String> substitui =
        ativas().stream()
            .filter(t -> marcadas.contains(t.id()))
            .map(br.com.cca.gestao.turmas.dominio.Turma::nome)
            .toList();
    if (!substitui.isEmpty())
      throw new Falha(
          409, "professor_com_substituicoes", Map.of("turmas", String.join(", ", substitui)));
  }

  @Override
  public Map<Long, List<Turma>> de(Collection<Long> professores) {
    var futuras = substituicoes.findByFimGreaterThanEqualOrderById(Datas.hoje());
    Map<Long, List<Turma>> r = new HashMap<>();
    for (var t : ativas()) {
      incluir(r, professores, t.atual().professorId(), t, null);
      for (var s : futuras)
        if (s.turmaId() == t.id())
          incluir(r, professores, s.substitutoId(), t, new Periodo(s.inicio(), s.fim()));
    }
    return r;
  }

  private static void incluir(
      Map<Long, List<Turma>> r,
      Collection<Long> professores,
      long professor,
      br.com.cca.gestao.turmas.dominio.Turma t,
      Periodo substituicao) {
    if (professores.contains(professor))
      r.computeIfAbsent(professor, x -> new ArrayList<>())
          .add(new Turma(t.id(), t.nome(), t.dados().emoji(), t.horarios(), substituicao));
  }

  @Override
  public boolean idiomaAtivo(long idiomaId) {
    return ativas().stream().anyMatch(t -> t.idiomaId() == idiomaId);
  }

  @Override
  public boolean emUso(long livroId) {
    return turmas.usamLivro(livroId);
  }

  @Override
  public void avaliacaoAtivada(long livroId, long esquemaId) {
    for (var t : ativas()) if (t.atual().livroId() == livroId) t.receberAvaliacao(esquemaId);
    turmas.flush();
  }
}
