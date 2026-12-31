package br.com.cca.gestao.backups.aplicacao;

import br.com.cca.gestao.acesso.aplicacao.Reautenticacao;
import br.com.cca.gestao.backups.infra.RestauracoesNoBanco;
import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import java.time.Instant;
import java.util.List;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

/**
 * O pedido da direção. Nada muda no sistema em uso: o responsável técnico abre a cópia ao lado, os
 * dois conferem, e só então ela entra no lugar.
 */
@Service
public class Restauracoes {
  private static final String PALAVRA = "RESTAURAR";

  public record Restauracao(
      long id,
      long backupId,
      Instant backupEm,
      String motivo,
      String situacao,
      Instant em,
      String por) {}

  private final RestauracoesNoBanco banco;
  private final Reautenticacao senhaDeNovo;
  private final Auditoria auditoria;

  Restauracoes(RestauracoesNoBanco banco, Reautenticacao senhaDeNovo, Auditoria auditoria) {
    this.banco = banco;
    this.senhaDeNovo = senhaDeNovo;
    this.auditoria = auditoria;
  }

  List<Restauracao> todas() {
    return banco.todas();
  }

  public void pedir(long backup, String motivo, String senha, String palavra, UsuarioAtual quem) {
    String situacao = banco.situacaoDoBackup(backup).orElseThrow(Falha::naoEncontrado);
    if (!situacao.equals("CONCLUIDO")) throw new Falha(409, "backup_invalido");
    if (banco.aberta()) throw aberta();
    Falha.exigir(!motivo.isBlank());
    senhaDeNovo.conferir(quem, senha);
    if (!PALAVRA.equals(palavra)) throw new Falha(400, "palavra_incorreta");
    try {
      auditar(Auditoria.Acao.CRIOU, banco.criar(backup, motivo.strip(), quem.nome()));
    } catch (DuplicateKeyException e) {
      throw aberta(); // dois pedidos ao mesmo tempo
    }
  }

  public void cancelar(long id) {
    if (!banco.existe(id)) throw Falha.naoEncontrado();
    if (!banco.cancelar(id)) throw new Falha(409, "restauracao_encerrada");
    auditar(Auditoria.Acao.ALTEROU, id);
  }

  private static Falha aberta() {
    return new Falha(409, "restauracao_aberta");
  }

  private void auditar(Auditoria.Acao acao, long id) {
    auditoria.registrar(
        acao,
        new Auditavel.Registro(
            "seguranca", "restauracao", "" + id, null, null, "Restauração " + id, null),
        List.of());
  }
}
