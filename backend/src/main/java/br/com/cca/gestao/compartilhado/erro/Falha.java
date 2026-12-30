package br.com.cca.gestao.compartilhado.erro;

import java.util.Map;

/** Erro previsto. O {@code codigo} tem tradução na tela; nenhum dado pessoal entra aqui. */
public class Falha extends RuntimeException {
  private final int status;
  private final transient Map<String, Object> dados;

  public Falha(int status, String codigo) {
    this(status, codigo, null);
  }

  public Falha(int status, String codigo, Map<String, Object> dados) {
    super(codigo, null, false, false);
    this.status = status;
    this.dados = dados;
  }

  public static Falha invalido() {
    return new Falha(400, "dados_invalidos");
  }

  /** Vale também para o que existe mas está fora do alcance da pessoa. */
  public static Falha naoEncontrado() {
    return new Falha(404, "nao_encontrado");
  }

  public static void exigir(boolean condicao) {
    if (!condicao) throw invalido();
  }

  public int status() {
    return status;
  }

  public String codigo() {
    return getMessage();
  }

  public Map<String, Object> dados() {
    return dados;
  }
}
