package br.com.cca.gestao.matriculas.infra;

import br.com.cca.gestao.arquivos.aplicacao.Anexos;
import br.com.cca.gestao.compartilhado.privacidade.Anonimizacao;
import br.com.cca.gestao.compartilhado.privacidade.DadosPessoais;
import br.com.cca.gestao.compartilhado.privacidade.Secao;
import br.com.cca.gestao.compartilhado.privacidade.Secoes;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Fica só que houve um contrato: número, datas e valores. A cópia assinada é apagada aqui; o texto
 * e os dados da pessoa saem junto com a auditoria, por função do banco.
 */
@Component
class ContratosDoTitular implements DadosPessoais {
  private static final String NUMERO = "lpad(ordem::text, 4, '0') || '/' || ano_emissao";

  private final Secoes secoes;
  private final JdbcClient banco;
  private final Anexos anexos;

  ContratosDoTitular(Secoes secoes, JdbcClient banco, Anexos anexos) {
    this.secoes = secoes;
    this.banco = banco;
    this.anexos = anexos;
  }

  @Override
  public List<Secao> exportar(Titular.Tipo tipo, long id) {
    return switch (tipo) {
      case alunos ->
          List.of(
              secoes.ler(
                  "contratos",
                  "data numero tipo ano livro situacao rg endereco telefone",
                  "SELECT data, "
                      + NUMERO
                      + """
                      , tipo, ano, livro, situacao, pessoa->>'rg', pessoa->>'endereco',
                        pessoa->>'celular'
                      FROM contrato WHERE aluno_id = :id ORDER BY id
                      """,
                  id));
      case responsaveis ->
          List.of(
              secoes.ler(
                  "contratos",
                  "data numero cpf rg situacao",
                  "SELECT data, "
                      + NUMERO
                      + """
                      , pessoa->>'responsavelCpf', pessoa->>'responsavelRg', situacao
                      FROM contrato WHERE responsavel_id = :id ORDER BY id
                      """,
                  id));
      case equipe -> List.of();
    };
  }

  @Override
  public void apagar(Anonimizacao a) {
    // Lista vazia não é aceita no IN, e ninguém tem o número zero.
    List<Long> ids =
        banco
            .sql("SELECT id FROM contrato WHERE aluno_id = :aluno OR responsavel_id IN (:resp)")
            .param("aluno", a.alunoId() == null ? 0L : a.alunoId())
            .param("resp", a.responsaveis().isEmpty() ? List.of(0L) : a.responsaveis())
            .query(Long.class)
            .list();
    anexos.apagarDe("contrato", ids);
  }
}
