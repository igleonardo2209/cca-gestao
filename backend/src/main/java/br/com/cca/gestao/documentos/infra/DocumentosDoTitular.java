package br.com.cca.gestao.documentos.infra;

import br.com.cca.gestao.compartilhado.privacidade.DadosPessoais;
import br.com.cca.gestao.compartilhado.privacidade.Secao;
import br.com.cca.gestao.compartilhado.privacidade.Secoes;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import java.util.List;
import org.springframework.stereotype.Component;

/** O conteúdo guardado é limpo junto com a auditoria, por função do banco. */
@Component
class DocumentosDoTitular implements DadosPessoais {
  private final Secoes secoes;

  DocumentosDoTitular(Secoes secoes) {
    this.secoes = secoes;
  }

  @Override
  public List<Secao> exportar(Titular.Tipo tipo, long id) {
    if (tipo != Titular.Tipo.alunos) return List.of();
    return List.of(
        secoes.ler(
            "documentos",
            "data tipo numero",
            """
            SELECT data, tipo, lpad(ordem::text, 4, '0') || '/' || ano FROM documento
            WHERE aluno_id = :id ORDER BY id
            """,
            id));
  }
}
