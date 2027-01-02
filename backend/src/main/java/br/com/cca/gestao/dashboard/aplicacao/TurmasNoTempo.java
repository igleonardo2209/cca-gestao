package br.com.cca.gestao.dashboard.aplicacao;

import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Component;

/** Quantas turmas estavam funcionando em um dia. */
@Component
class TurmasNoTempo {
  private final TurmasEmAula turmas;
  private final Movimentos movimentos;

  TurmasNoTempo(TurmasEmAula turmas, Movimentos movimentos) {
    this.turmas = turmas;
    this.movimentos = movimentos;
  }

  long ativasEm(LocalDate dia, UsuarioAtual quem) {
    if (!quem.pode("turmas:ver")) return 0;
    var encerradas = movimentos.marcos(Movimentos.Ficha.TURMA, Set.of("ENCERRAMENTO"));
    return turmas.visiveis("turmas:ver", quem).stream()
        .filter(t -> !t.livros().getFirst().inicio().isAfter(dia))
        .filter(t -> abertaEm(t, encerradas.getOrDefault(t.id(), List.of()), dia))
        .count();
  }

  private static boolean abertaEm(TurmaEmAula t, List<Movimentos.Marco> fim, LocalDate dia) {
    if (t.ativa() || fim.isEmpty()) return t.ativa();
    return fim.getLast().em().atZone(Datas.ZONA).toLocalDate().isAfter(dia);
  }
}
