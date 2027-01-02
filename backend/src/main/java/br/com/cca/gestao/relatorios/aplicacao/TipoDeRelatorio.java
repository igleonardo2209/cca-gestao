package br.com.cca.gestao.relatorios.aplicacao;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.stream.Stream;

/** Os mesmos das telas. O nome em minúsculas é o que vai no endereço. */
public enum TipoDeRelatorio {
  ALUNOS(false, Exigida.ALUNOS),
  HISTORICO(false, Exigida.ALUNOS, Exigida.NOTAS, Exigida.FREQUENCIA),
  FREQUENCIA_ALUNOS(true, Exigida.FREQUENCIA),
  FREQUENCIA_TURMAS(true, Exigida.FREQUENCIA),
  FALTAS(true, Exigida.FREQUENCIA),
  NOTAS(true, Exigida.NOTAS),
  MEDIAS_ALUNOS(false, Exigida.NOTAS),
  MEDIAS_TURMAS(false, Exigida.NOTAS),
  RECUPERACOES(false, Exigida.NOTAS),
  APROVACAO(false, Exigida.NOTAS),
  RISCOS(false, Exigida.NOTAS, Exigida.FREQUENCIA),
  TURMAS(false, Exigida.TURMAS),
  PROFESSORES(true, Exigida.PROFESSORES, Exigida.FREQUENCIA),
  DESEMPENHO(false, Exigida.PROFESSORES, Exigida.NOTAS),
  AUSENCIAS(true, Exigida.PROFESSORES),
  SUBSTITUICOES(true, Exigida.PROFESSORES, Exigida.TURMAS);

  static final class Exigida {
    static final String ALUNOS = "alunos:ver";
    static final String FREQUENCIA = "frequencia:ver";
    static final String NOTAS = "avaliacoes:ver";
    static final String TURMAS = "turmas:ver";
    static final String PROFESSORES = "professores:ver";

    private Exigida() {}
  }

  private final boolean comPeriodo;
  private final List<String> exige;

  TipoDeRelatorio(boolean comPeriodo, String... exige) {
    this.comPeriodo = comPeriodo;
    this.exige = List.of(exige);
  }

  public static Optional<TipoDeRelatorio> de(String id) {
    return Stream.of(values()).filter(t -> t.id().equals(id)).findFirst();
  }

  public String id() {
    return name().toLowerCase(Locale.ROOT);
  }

  boolean comPeriodo() {
    return comPeriodo;
  }

  /** Além de {@code relatorios:ver}: ninguém vê aqui o que não veria no módulo. */
  List<String> exige() {
    return exige;
  }
}
