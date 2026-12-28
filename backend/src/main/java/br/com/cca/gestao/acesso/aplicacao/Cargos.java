package br.com.cca.gestao.acesso.aplicacao;

import br.com.cca.gestao.acesso.dominio.Perfil;
import br.com.cca.gestao.acesso.infra.ConsultaSeguranca;
import br.com.cca.gestao.acesso.infra.PerfilRepository;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.Permissao;
import br.com.cca.gestao.compartilhado.seguranca.Permissoes;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

/** O que cada cargo pode fazer. */
@Service
@Transactional
public class Cargos {
  public record Regra(Alcance alcance, List<String> permissoes) {}

  public record Mudanca(String campo, boolean de, boolean para) {}

  public record Historico(Instant em, String por, List<Mudanca> mudancas) {}

  public record DoCargo(
      Cargo cargo,
      Alcance alcance,
      List<String> permissoes,
      Regra padrao,
      long pessoas,
      List<Historico> historico) {}

  private final PerfilRepository perfis;
  private final ConsultaSeguranca consulta;
  private final Usuarios usuarios;

  Cargos(PerfilRepository perfis, ConsultaSeguranca consulta, Usuarios usuarios) {
    this.perfis = perfis;
    this.consulta = consulta;
    this.usuarios = usuarios;
  }

  @Transactional(readOnly = true)
  public DoCargo ver(Cargo cargo) {
    impedirDirecao(cargo);
    return montar(perfis.findById(cargo).orElseThrow());
  }

  public DoCargo gravar(Cargo cargo, Alcance alcance, Collection<String> pedidas) {
    impedirDirecao(cargo);
    Set<String> novas = new LinkedHashSet<>(pedidas);
    for (String codigo : novas) {
      Permissao p = Permissoes.achar(codigo).orElseThrow(Falha::invalido);
      if (p.somente() != null && !p.somente().contains(cargo))
        throw new Falha(403, "permissao_exclusiva");
      Falha.exigir(p.cabe(cargo, alcance, novas));
    }
    Perfil perfil = perfis.travar(cargo);
    // Na ordem do catálogo: marcar e desmarcar a mesma permissão não vira mudança.
    perfil.mudar(alcance, ordenar(novas));
    perfis.flush();
    return montar(perfil);
  }

  private static List<String> ordenar(Collection<String> codigos) {
    return Permissoes.CATALOGO.stream().map(Permissao::codigo).filter(codigos::contains).toList();
  }

  private static void impedirDirecao(Cargo cargo) {
    if (cargo == Cargo.DIRECAO) throw Falha.naoEncontrado();
  }

  private DoCargo montar(Perfil p) {
    long pessoas =
        usuarios.listar().stream()
            .filter(u -> u.cargo() == p.cargo() && u.situacao() != Usuarios.Situacao.DESATIVADO)
            .count();
    return new DoCargo(
        p.cargo(),
        p.alcance(),
        ordenar(p.permissoes()),
        PADRAO.get(p.cargo()),
        pessoas,
        consulta.historico("perfil", p.cargo().name()).stream()
            .map(h -> new Historico(h.em(), h.por(), mudancas(h.campos())))
            .filter(h -> !h.mudancas.isEmpty())
            .toList());
  }

  /** A auditoria guarda "o que saiu, o que entrou"; a tela mostra uma linha por permissão. */
  private static List<Mudanca> mudancas(JsonNode campos) {
    List<Mudanca> l = new ArrayList<>();
    for (JsonNode c : campos) {
      if ("alcance".equals(c.path("campo").asString()))
        l.add(
            0,
            new Mudanca(
                "permissoes.todas_turmas",
                "TODOS".equals(c.path("de").asString()),
                "TODOS".equals(c.path("para").asString())));
      else {
        for (String s : separar(c.path("de"))) l.add(new Mudanca("permissoes." + s, true, false));
        for (String s : separar(c.path("para"))) l.add(new Mudanca("permissoes." + s, false, true));
      }
    }
    return l;
  }

  private static String[] separar(JsonNode v) {
    return v.isString() ? v.asString().split(", ") : new String[0];
  }

  /** Ponto de partida de cada cargo, igual ao que a primeira migration grava. */
  private static final Map<Cargo, Regra> PADRAO =
      Map.of(
          Cargo.COORDENACAO,
          new Regra(
              Alcance.TODOS,
              ordenar(
                  List.of(
                      "alunos:ver",
                      "ausencias:registrar",
                      "avaliacoes:ver",
                      "boletim:observar",
                      "calendario:editar",
                      "calendario:ver",
                      "chamada:aprovar",
                      "comunicados:ver",
                      "fechamento:revisar",
                      "frequencia:ver",
                      "horarios:ver",
                      "materiais:editar",
                      "materiais:ver",
                      "meta:editar",
                      "mural:ver",
                      "notas:lancar",
                      "notas:reabrir",
                      "planejamento:comentar",
                      "planejamento:ver",
                      "professores:ver",
                      "relatorios:ver",
                      "turmas:ver"))),
          Cargo.SECRETARIA,
          new Regra(
              Alcance.TODOS,
              ordenar(
                  List.of(
                      "alunos:editar",
                      "alunos:ver",
                      "ausencias:registrar",
                      "avaliacoes:ver",
                      "calendario:editar",
                      "calendario:ver",
                      "comunicados:editar",
                      "comunicados:ver",
                      "documentos:ver",
                      "faltas:justificar",
                      "frequencia:ver",
                      "funcionarios:editar",
                      "funcionarios:ver",
                      "horarios:ver",
                      "materiais:editar",
                      "materiais:ver",
                      "mural:ver",
                      "professores:editar",
                      "professores:ver",
                      "relatorios:ver",
                      "turmas:editar",
                      "turmas:ver"))),
          Cargo.PROFESSOR,
          new Regra(
              Alcance.PROPRIAS_TURMAS,
              ordenar(
                  List.of(
                      "alunos:ver",
                      "avaliacoes:ver",
                      "boletim:observar",
                      "calendario:ver",
                      "chamada:registrar",
                      "comunicados:ver",
                      "faltas:justificar",
                      "frequencia:ver",
                      "horarios:ver",
                      "materiais:ver",
                      "meta:editar",
                      "mural:ver",
                      "notas:lancar",
                      "planejamento:editar",
                      "planejamento:ver",
                      "turmas:ver"))));
}
