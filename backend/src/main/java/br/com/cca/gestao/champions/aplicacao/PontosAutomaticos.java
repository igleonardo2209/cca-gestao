package br.com.cca.gestao.champions.aplicacao;

import br.com.cca.gestao.champions.aplicacao.ValoresDosPontos.Origem;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

/**
 * O que pontua sem ninguém lançar. Nada é copiado para cá: corrigir a presença ou a nota corrige o
 * Champions na leitura seguinte.
 */
public interface PontosAutomaticos {
  enum Fonte {
    CLUBE("/conversation-club/"),
    THEMATIC("/thematic-class/");

    private final String rota;

    Fonte(String rota) {
      this.rota = rota;
    }

    String rota(long id) {
      return rota + id;
    }
  }

  /**
   * @param fonteId o encontro ou a Thematic Class
   * @param cada quanto cada aluno deu, no valor do dia do lançamento
   */
  record Ponto(
      Origem origem,
      long fonteId,
      LocalDate data,
      String tema,
      long turmaId,
      List<Long> alunoIds,
      int cada) {}

  Fonte fonte();

  /** Do mais antigo para o mais novo. */
  List<Ponto> todos();

  /** Os encontros ou Thematic Classes que a pessoa pode abrir. */
  Set<Long> abertosPara(UsuarioAtual quem);

  /** Destas, as turmas em que os pontos vêm sozinhos no dia. Nas outras, são lançados à mão. */
  Set<Long> turmas(List<TurmaEmAula> l, LocalDate dia);
}
