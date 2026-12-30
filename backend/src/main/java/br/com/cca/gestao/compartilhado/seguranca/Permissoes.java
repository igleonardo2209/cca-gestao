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
  private static final Set<Cargo> COORDENACAO = Set.of(Cargo.COORDENACAO);

  public static final List<Permissao> CATALOGO =
      List.of(
          new Permissao("alunos:ver", true, false, null, null),
          new Permissao("alunos:editar", false, true, null, "alunos:ver"),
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
          new Permissao("chamada:aprovar", false, true, COORDENACAO, "frequencia:ver"),
          new Permissao("avaliacoes:ver", true, false, null, null),
          new Permissao("notas:lancar", true, false, null, "avaliacoes:ver"),
          new Permissao("boletim:observar", true, false, null, "avaliacoes:ver"),
          new Permissao("notas:reabrir", false, true, COORDENACAO, "avaliacoes:ver"),
          new Permissao("ano:editar", false, true, null, "avaliacoes:ver"),
          new Permissao("fechamento:revisar", false, true, COORDENACAO, "avaliacoes:ver"),
          new Permissao("fechamento:confirmar", false, true, SO_DIRECAO, "avaliacoes:ver"),
          new Permissao("planejamento:ver", true, false, null, null),
          new Permissao("planejamento:editar", true, false, null, "planejamento:ver"),
          new Permissao("planejamento:comentar", false, true, null, "planejamento:ver"),
          new Permissao("materiais:ver", false, false, null, null),
          new Permissao("materiais:editar", false, false, null, "materiais:ver"),
          new Permissao("calendario:ver", false, false, null, null),
          new Permissao("calendario:editar", false, false, null, "calendario:ver"),
          new Permissao("comunicados:ver", false, false, null, null),
          new Permissao("comunicados:editar", false, false, null, "comunicados:ver"),
          new Permissao("comunicados:leituras", false, false, null, "comunicados:ver"),
          new Permissao("mural:ver", false, false, null, null),
          new Permissao("documentos:ver", false, true, null, null),
          new Permissao("relatorios:ver", false, true, null, null),
          new Permissao("usuarios:ver", false, false, SO_DIRECAO, null),
          new Permissao("configuracoes:ver", false, false, SO_DIRECAO, null),
          new Permissao("seguranca:ver", false, false, SO_DIRECAO, null));

  private Permissoes() {}

  public static Optional<Permissao> achar(String codigo) {
    return CATALOGO.stream().filter(p -> p.codigo().equals(codigo)).findFirst();
  }

  /** Do cadastro do cargo para o que a sessão usa: permissão → alcance. A direção tem tudo. */
  public static Map<String, Alcance> expandir(
      Cargo cargo, Alcance alcance, Collection<String> dadas) {
    Map<String, Alcance> todas = new LinkedHashMap<>();
    // O dashboard é a página inicial: todo mundo tem.
    todas.put("dashboard:ver", Alcance.TODOS);
    for (Permissao p : CATALOGO)
      if (cargo == Cargo.DIRECAO || dadas.contains(p.codigo()))
        todas.put(p.codigo(), p.porTurma() && cargo != Cargo.DIRECAO ? alcance : Alcance.TODOS);
    return todas;
  }
}
