package br.com.cca.gestao.matriculas.infra;

import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** O que cada aluno ativo estuda hoje, e o período de rematrícula. */
@Repository
public class Cursos {
  public record Curso(String idioma, String livro, String colecao) {}

  public record ParaContrato(long id, String codigo, String nome, String idiomas) {}

  public record Periodo(int ano, LocalDate inicio, LocalDate fim) {}

  /**
   * @param foto versão; 0 sem foto
   * @param contratoId o do ano novo, se já saiu
   * @param situacao FALTA, EMITIDO ou ASSINADO
   */
  public record Renovacao(
      long alunoId,
      String aluno,
      String codigo,
      long foto,
      String idioma,
      String livro,
      String turma,
      Long contratoId,
      String situacao) {}

  private final JdbcClient banco;

  Cursos(JdbcClient banco) {
    this.banco = banco;
  }

  public List<Curso> de(long alunoId) {
    return banco
        .sql(
            """
            SELECT i.nome AS idioma, l.nome AS livro, l.colecao FROM percurso p
            JOIN aluno a ON a.id = p.aluno_id AND a.situacao = 'ATIVO'
            JOIN idioma i ON i.id = p.idioma_id JOIN livro l ON l.id = p.livro_id
            WHERE p.aluno_id = ? AND p.situacao = 'EM_CURSO' ORDER BY p.ordem
            """)
        .param(alunoId)
        .query(Curso.class)
        .list();
  }

  public List<ParaContrato> alunos() {
    return banco
        .sql(
            """
            SELECT a.id, a.codigo, a.nome, coalesce((
              SELECT string_agg(i.nome, ', ' ORDER BY p.ordem) FROM percurso p
              JOIN idioma i ON i.id = p.idioma_id
              WHERE p.aluno_id = a.id AND p.situacao = 'EM_CURSO'), '') AS idiomas
            FROM aluno a WHERE a.situacao = 'ATIVO' ORDER BY a.id
            """)
        .query(ParaContrato.class)
        .list();
  }

  /** Matrícula nova para o próprio ano não é renovação, e fica de fora. */
  public List<Renovacao> renovacoes(int ano) {
    return banco
        .sql(
            """
            SELECT a.id AS aluno_id, a.nome AS aluno, a.codigo, coalesce(f.versao, 0) AS foto,
              i.nome AS idioma, l.nome AS livro, coalesce(t.nome, '') AS turma,
              c.id AS contrato_id, coalesce(c.situacao, 'FALTA') AS situacao
            FROM percurso p
            JOIN aluno a ON a.id = p.aluno_id AND a.situacao = 'ATIVO'
            JOIN idioma i ON i.id = p.idioma_id JOIN livro l ON l.id = p.livro_id
            LEFT JOIN foto f ON f.dono_tipo = 'ALUNO' AND f.dono_id = a.id
            LEFT JOIN vinculo v
              ON v.aluno_id = a.id AND v.idioma_id = p.idioma_id AND v.fim IS NULL
            LEFT JOIN turma t ON t.id = v.turma_id
            LEFT JOIN contrato c ON c.aluno_id = a.id AND c.idioma = i.nome AND c.ano = ?
              AND c.situacao <> 'CANCELADO'
            WHERE p.situacao = 'EM_CURSO' AND c.tipo IS DISTINCT FROM 'MATRICULA'
            ORDER BY a.nome_busca, a.id, p.ordem
            """)
        .param(ano)
        .query(Renovacao.class)
        .list();
  }

  /** Do ano mais novo para o mais antigo. */
  public List<Periodo> periodos() {
    return banco
        .sql("SELECT ano, inicio, fim FROM periodo_rematricula ORDER BY ano DESC")
        .query(Periodo.class)
        .list();
  }

  public void gravar(Periodo p) {
    banco
        .sql(
            """
            INSERT INTO periodo_rematricula (ano, inicio, fim) VALUES (?, ?, ?)
            ON CONFLICT (ano) DO UPDATE SET inicio = excluded.inicio, fim = excluded.fim
            """)
        .params(p.ano, p.inicio, p.fim)
        .update();
  }
}
