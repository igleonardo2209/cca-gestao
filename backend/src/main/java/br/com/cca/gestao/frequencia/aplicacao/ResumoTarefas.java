package br.com.cca.gestao.frequencia.aplicacao;

/** Tarefas de casa conferidas. O que não foi conferido não aparece. */
public record ResumoTarefas(long feitas, long parte, long naoFeitas) {
  static final ResumoTarefas NENHUMA = new ResumoTarefas(0, 0, 0);

  ResumoTarefas mais(ResumoTarefas o) {
    return new ResumoTarefas(feitas + o.feitas, parte + o.parte, naoFeitas + o.naoFeitas);
  }

  public long total() {
    return feitas + parte + naoFeitas;
  }
}
