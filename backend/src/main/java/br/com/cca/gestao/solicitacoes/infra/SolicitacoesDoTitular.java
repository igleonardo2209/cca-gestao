package br.com.cca.gestao.solicitacoes.infra;

import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.privacidade.Anonimizacao;
import br.com.cca.gestao.compartilhado.privacidade.DadosPessoais;
import br.com.cca.gestao.compartilhado.privacidade.Secao;
import br.com.cca.gestao.compartilhado.privacidade.Secoes;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import java.util.Comparator;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** O que a pessoa da equipe pediu, e o nome de aluno que alguém tenha escrito em um pedido. */
@Component
class SolicitacoesDoTitular implements DadosPessoais {
  private final JdbcClient banco;
  private final Secoes secoes;
  private final Avisos avisos;

  SolicitacoesDoTitular(JdbcClient banco, Secoes secoes, Avisos avisos) {
    this.banco = banco;
    this.secoes = secoes;
    this.avisos = avisos;
  }

  @Override
  public List<Secao> exportar(Titular.Tipo tipo, long id) {
    if (tipo != Titular.Tipo.equipe) return List.of();
    return List.of(
        secoes.ler(
            "solicitacoes",
            "data conteudo",
            """
            SELECT (em AT TIME ZONE 'America/Sao_Paulo')::date,
              concat_ws(' · ', nullif(assunto, ''), prova, nullif(paginas, ''),
                nullif(detalhe, ''))
            FROM solicitacao WHERE autor_id = :id ORDER BY id
            """,
            id));
  }

  /** Só acha o nome escrito por inteiro: o pedido é texto livre, sem ligação com o cadastro. */
  @Override
  public void apagar(Anonimizacao a) {
    var nomes =
        a.nomes().stream().sorted(Comparator.comparingInt(String::length).reversed()).toList();
    for (String nome : nomes) {
      List<Long> citam =
          banco
              .sql(
                  """
                  SELECT id FROM solicitacao s WHERE strpos(assunto, :nome) > 0
                    OR strpos(detalhe, :nome) > 0 OR EXISTS (SELECT FROM passo_solicitacao p
                      WHERE p.solicitacao_id = s.id AND strpos(p.texto, :nome) > 0)
                  """)
              .param("nome", nome)
              .query(Long.class)
              .list();
      if (citam.isEmpty()) continue;
      for (String sql :
          List.of(
              """
              UPDATE solicitacao SET assunto = left(replace(assunto, :nome, :novo), 120),
                detalhe = left(replace(detalhe, :nome, :novo), 1000) WHERE id IN (:ids)
              """,
              """
              UPDATE passo_solicitacao SET texto = left(replace(texto, :nome, :novo), 1000)
              WHERE solicitacao_id IN (:ids)
              """))
        banco
            .sql(sql)
            .param("nome", nome)
            .param("novo", Anonimizacao.ANONIMO)
            .param("ids", citam)
            .update();
      // O aviso repete o assunto.
      for (long id : citam) avisos.retirar("solicitacao:" + id);
    }
  }
}
