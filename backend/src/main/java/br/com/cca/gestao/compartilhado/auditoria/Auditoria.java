package br.com.cca.gestao.compartilhado.auditoria;

import br.com.cca.gestao.compartilhado.erro.Problema;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import java.util.List;
import java.util.Optional;
import org.slf4j.MDC;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Grava a auditoria na mesma transação da mudança: se uma falha, a outra não fica. */
@Component
public class Auditoria {
  /** Mudança feita sem ninguém conectado: comando no servidor ou bloqueio automático. */
  private static final String SERVIDOR = "Servidor";

  public enum Acao {
    CRIOU,
    ALTEROU,
    EXCLUIU,
    CONSULTOU,
    EXPORTOU
  }

  private final JdbcClient banco;
  private final JsonMapper json;

  Auditoria(JdbcClient banco, JsonMapper json) {
    this.banco = banco;
    this.json = json;
  }

  /** Os nomes que a pessoa já teve, tirados das mudanças de cadastro. */
  public List<String> nomes(String pessoaTipo, long pessoaId) {
    return banco
        .sql(
            """
            SELECT DISTINCT n FROM auditoria a, jsonb_array_elements(a.campos) c,
              LATERAL (VALUES (c->>'de'), (c->>'para')) AS x (n)
            WHERE a.pessoa_tipo = ? AND a.pessoa_id = ? AND a.modulo = 'alunos'
              AND a.registro_tipo IN ('aluno', 'responsavel') AND c->>'campo' = 'nome' AND n <> ''
            """)
        .params(pessoaTipo, pessoaId)
        .query(String.class)
        .list();
  }

  /**
   * Tira os valores de quem foi anonimizado, da auditoria e dos documentos emitidos. A aplicação
   * não pode mudar essas tabelas: quem muda é uma função do banco, que confere o cadastro antes.
   */
  public void esquecer(String pessoaTipo, long pessoaId) {
    banco
        .sql("SELECT 1 FROM (SELECT esquecer_pessoa(?, ?)) x")
        .params(pessoaTipo, pessoaId)
        .query(Integer.class)
        .single();
  }

  public void registrar(Acao acao, Auditavel.Registro r, List<CampoAuditado> campos) {
    Optional<UsuarioAtual> u = UsuarioAtual.buscar();
    banco
        .sql(
            """
            INSERT INTO auditoria (usuario_id, cargo, acao, modulo, registro_tipo, registro_id,
              pessoa_tipo, pessoa_id, texto, rota, campos, aparelho, ip, correlacao)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?, ?::inet, ?)
            """)
        .params(
            u.map(UsuarioAtual::id).orElse(null),
            u.map(x -> x.cargo().name()).orElse(null),
            acao.name(),
            r.modulo(),
            r.tipo(),
            r.id(),
            r.pessoaTipo(),
            r.pessoaId(),
            r.texto(),
            acao == Acao.EXCLUIU ? null : r.rota(),
            json.writeValueAsString(campos),
            u.map(x -> x.aparelho().nome()).orElse(SERVIDOR),
            u.map(x -> x.aparelho().ip()).orElse(null),
            MDC.get(Problema.CORRELACAO))
        .update();
  }
}
