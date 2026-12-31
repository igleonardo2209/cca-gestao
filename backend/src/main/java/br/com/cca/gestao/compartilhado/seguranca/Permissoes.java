package br.com.cca.gestao.compartilhado.seguranca;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/** Tudo o que se pode permitir. Um teste confere que é igual ao catálogo das telas. */
public final class Permissoes {
  private static final Set<Cargo> SO_DIRECAO = Set.of();
  private static final Set<Cargo> COORDENACOES =
      Set.of(Cargo.COORDENACAO, Cargo.COORDENACAO_PROFESSOR);
  private static final Set<Cargo> COORDENACOES_E_SECRETARIA =
      Set.of(Cargo.COORDENACAO, Cargo.COORDENACAO_PROFESSOR, Cargo.SECRETARIA);
  private static final Set<Cargo> SO_SECRETARIA = Set.of(Cargo.SECRETARIA);

  /** Única permissão da TV. Não está no catálogo: ninguém a recebe nem a perde. */
  public static final String TELA_DA_TV = "tv:exibir";

  /** Só do administrador: nem a direção a recebe. Também fica fora do catálogo (D129). */
  public static final String FALHAS = "falhas:ver";

  /** O que é de quem dá a aula: a coordenação que dá aula só faz nas próprias turmas (D75). */
  private static final Set<String> DE_QUEM_DA_AULA =
      Set.of("chamada:registrar", "faltas:justificar", "planejamento:editar");

  public static final List<Permissao> CATALOGO =
      List.of(
          new Permissao("solicitacoes:ver", false, false, null, null),
          new Permissao("alunos:ver", true, false, null, null),
          new Permissao("alunos:editar", false, true, null, "alunos:ver"),
          new Permissao("anotacoes:ver", true, false, null, "alunos:ver"),
          new Permissao("anotacoes:escrever", true, false, null, "anotacoes:ver"),
          new Permissao("matriculas:ver", false, true, COORDENACOES_E_SECRETARIA, null),
          new Permissao("matriculas:editar", false, true, SO_SECRETARIA, "matriculas:ver"),
          new Permissao("matriculas:periodo", false, true, SO_DIRECAO, "matriculas:ver"),
          new Permissao("professores:ver", false, false, null, null),
          new Permissao("professores:editar", false, false, null, "professores:ver"),
          new Permissao("ausencias:registrar", false, false, null, "professores:ver"),
          new Permissao("funcionarios:ver", false, false, null, null),
          new Permissao("funcionarios:editar", false, false, null, "funcionarios:ver"),
          new Permissao("turmas:ver", true, false, null, null),
          new Permissao("turmas:editar", false, true, null, "turmas:ver"),
          new Permissao("meta:editar", true, false, null, "turmas:ver"),
          new Permissao("excecoes:autorizar", false, true, SO_DIRECAO, "turmas:ver"),
          new Permissao("horarios:ver", true, false, null, null),
          new Permissao("frequencia:ver", true, false, null, null),
          new Permissao("chamada:registrar", true, false, null, "frequencia:ver"),
          new Permissao("faltas:justificar", true, false, null, "frequencia:ver"),
          new Permissao("reposicoes:marcar", true, false, null, "frequencia:ver"),
          new Permissao("chamada:aprovar", false, true, COORDENACOES, "frequencia:ver"),
          new Permissao("avaliacoes:ver", true, false, null, null),
          new Permissao("notas:lancar", true, false, null, "avaliacoes:ver"),
          new Permissao("boletim:observar", true, false, null, "avaliacoes:ver"),
          new Permissao("notas:reabrir", false, true, COORDENACOES, "avaliacoes:ver"),
          new Permissao("ano:editar", false, true, null, "avaliacoes:ver"),
          new Permissao("fechamento:revisar", false, true, COORDENACOES, "avaliacoes:ver"),
          new Permissao("fechamento:confirmar", false, true, SO_DIRECAO, "avaliacoes:ver"),
          new Permissao("planejamento:ver", true, false, null, null),
          new Permissao("planejamento:editar", true, false, null, "planejamento:ver"),
          new Permissao("planejamento:comentar", false, true, null, "planejamento:ver"),
          new Permissao("materiais:ver", false, false, null, null),
          new Permissao("materiais:editar", false, false, null, "materiais:ver"),
          new Permissao("materiais:pdf", false, false, SO_SECRETARIA, "materiais:ver"),
          new Permissao("calendario:ver", false, false, null, null),
          new Permissao("calendario:editar", false, false, null, "calendario:ver"),
          new Permissao("comunicados:ver", false, false, null, null),
          new Permissao("comunicados:editar", false, false, null, "comunicados:ver"),
          new Permissao("comunicados:leituras", false, false, null, "comunicados:ver"),
          new Permissao("champions:ver", false, false, null, null),
          new Permissao("champions:lancar", true, false, null, "champions:ver"),
          new Permissao("champions:editar", false, false, null, "champions:ver"),
          new Permissao("thematic:ver", true, false, null, null),
          new Permissao("thematic:marcar", true, false, null, "thematic:ver"),
          new Permissao("clube:ver", true, false, null, null),
          new Permissao("clube:marcar", true, false, null, "clube:ver"),
          new Permissao("tv:ver", false, false, null, null),
          new Permissao("tv:editar", false, false, null, "tv:ver"),
          new Permissao("mural:ver", false, false, null, null),
          new Permissao("documentos:ver", false, true, null, null),
          new Permissao("documentos:corrigir", false, true, SO_SECRETARIA, "documentos:ver"),
          new Permissao("gerador:ver", false, false, null, null),
          new Permissao("gerador:editar", false, false, null, "gerador:ver"),
          new Permissao("relatorios:ver", false, true, null, null),
          new Permissao("usuarios:ver", false, false, SO_DIRECAO, null),
          new Permissao("configuracoes:ver", false, false, SO_DIRECAO, null),
          new Permissao("seguranca:ver", false, false, SO_DIRECAO, null));

  private Permissoes() {}

  public static Optional<Permissao> achar(String codigo) {
    return CATALOGO.stream().filter(p -> p.codigo().equals(codigo)).findFirst();
  }

  /**
   * Do cadastro do cargo para o que a sessão usa: permissão → alcance. A direção e o administrador
   * têm tudo.
   */
  public static Map<String, Alcance> expandir(
      Cargo cargo, Alcance alcance, Collection<String> dadas) {
    if (cargo == Cargo.PAINEL) return Map.of(TELA_DA_TV, Alcance.TODOS);
    Map<String, Alcance> todas = new LinkedHashMap<>();
    // O dashboard é a página inicial: todo mundo tem.
    todas.put("dashboard:ver", Alcance.TODOS);
    for (Permissao p : CATALOGO)
      if (cargo.total() || dadas.contains(p.codigo()))
        todas.put(p.codigo(), alcanceDe(p, cargo, alcance));
    if (cargo == Cargo.ADMINISTRADOR) todas.put(FALHAS, Alcance.TODOS);
    return todas;
  }

  private static Alcance alcanceDe(Permissao p, Cargo cargo, Alcance alcance) {
    if (cargo == Cargo.COORDENACAO_PROFESSOR && DE_QUEM_DA_AULA.contains(p.codigo()))
      return Alcance.PROPRIAS_TURMAS;
    return p.porTurma() && !cargo.total() ? alcance : Alcance.TODOS;
  }
}
