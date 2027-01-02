package br.com.cca.gestao.clube.aplicacao;

import br.com.cca.gestao.champions.aplicacao.PontosAutomaticos;
import br.com.cca.gestao.clube.dominio.Encontro;
import br.com.cca.gestao.clube.infra.EncontroRepository;
import br.com.cca.gestao.clube.infra.PontosNoBanco;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Presença e dinâmica valem para a turma do aluno. */
@Component
class PontosDoClube implements PontosAutomaticos {
  private final PontosNoBanco pontos;
  private final EncontroRepository encontros;

  PontosDoClube(PontosNoBanco pontos, EncontroRepository encontros) {
    this.pontos = pontos;
    this.encontros = encontros;
  }

  @Override
  public Fonte fonte() {
    return Fonte.CLUBE;
  }

  @Override
  public List<Ponto> todos() {
    return pontos.todos();
  }

  @Override
  public Set<Long> abertosPara(UsuarioAtual quem) {
    if (!quem.pode(LeituraDoClube.VER)) return Set.of();
    return encontros.findAll().stream()
        .filter(e -> LeituraDoClube.alcanca(LeituraDoClube.VER, e.dados().professorId(), quem))
        .map(Encontro::id)
        .collect(Collectors.toSet());
  }

  /** Todo aluno pode ir ao clube. */
  @Override
  public Set<Long> turmas(List<TurmaEmAula> l, LocalDate dia) {
    return l.stream().map(TurmaEmAula::id).collect(Collectors.toSet());
  }
}
