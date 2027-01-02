package br.com.cca.gestao.acesso.aplicacao;

import br.com.cca.gestao.acesso.dominio.Preferencias;
import br.com.cca.gestao.acesso.dominio.Usuario;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.util.Map;

/**
 * O que as telas precisam saber de quem entrou.
 *
 * @param foto versão da foto; 0 é sem foto
 * @param trocarSenha até trocar, nada além da troca é permitido
 */
public record SessaoDaPessoa(
    long colaboradorId,
    long foto,
    String nome,
    String email,
    String usuario,
    Cargo cargo,
    Map<String, Alcance> permissoes,
    Preferencias preferencias,
    Usuario.Troca trocarSenha,
    Parametros parametros) {
  public record Parametros(int mediaPadrao, int vagasPadrao, int senhaMinimo) {}
}
