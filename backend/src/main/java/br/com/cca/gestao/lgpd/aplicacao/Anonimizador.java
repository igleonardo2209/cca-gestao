package br.com.cca.gestao.lgpd.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.TitularesDosAlunos;
import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.auditoria.CampoAuditado;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.privacidade.Anonimizacao;
import br.com.cca.gestao.compartilhado.privacidade.DadosPessoais;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import br.com.cca.gestao.lgpd.dominio.PedidoLgpd;
import br.com.cca.gestao.lgpd.infra.PedidoRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tira tudo o que identifica a pessoa e mantém notas, presenças e resultados sem dono, para os
 * números da escola continuarem certos. Ou limpa em todo lugar, ou em nenhum. Não tem volta.
 */
@Service
@Transactional
class Anonimizador {
  private final Fila fila;
  private final TitularesDosAlunos alunos;
  private final List<DadosPessoais> modulos;
  private final PedidoRepository pedidos;
  private final Auditoria auditoria;

  Anonimizador(
      Fila fila,
      TitularesDosAlunos alunos,
      List<DadosPessoais> modulos,
      PedidoRepository pedidos,
      Auditoria auditoria) {
    this.fila = fila;
    this.alunos = alunos;
    this.modulos = modulos;
    this.pedidos = pedidos;
    this.auditoria = auditoria;
  }

  /** Antes de pedir a senha, para o motivo certo aparecer. */
  @Transactional(readOnly = true)
  void conferir(Titular.Tipo tipo, long id) {
    Titular t = alunos.achar(tipo, id).orElseThrow(Falha::naoEncontrado);
    if (t.anonimizado()) throw new Falha(409, "anonimizado");
    if (!t.anonimizavel()) throw new Falha(409, "titular_ativo");
  }

  void anonimizar(Titular.Tipo tipo, long id) {
    fila.entrar();
    Anonimizacao a = alunos.anonimizar(tipo, id);
    modulos.forEach(m -> m.apagar(a));
    if (a.alunoId() != null) esquecer(Titular.Tipo.alunos, a.alunoId());
    a.responsaveis().forEach(r -> esquecer(Titular.Tipo.responsaveis, r));
  }

  /** Por último: a limpeza do cadastro também deixa os valores antigos na auditoria. */
  private void esquecer(Titular.Tipo tipo, long id) {
    pedidos.findByTitularTipoAndTitularId(tipo, id).forEach(PedidoLgpd::esquecer);
    pedidos.flush();
    auditoria.esquecer(tipo.name(), id);
    auditoria.registrar(
        Auditoria.Acao.ALTEROU,
        new Auditavel.Registro("seguranca", "titular", "" + id, tipo.name(), id, "", null),
        List.of(new CampoAuditado("anonimizado", false, true, null)));
  }
}
