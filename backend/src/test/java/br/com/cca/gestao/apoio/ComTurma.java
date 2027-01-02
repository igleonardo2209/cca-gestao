package br.com.cca.gestao.apoio;

import br.com.cca.gestao.compartilhado.valor.Datas;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;

/** Anos letivos em volta de hoje e turmas prontas, gravadas direto no banco. */
public abstract class ComTurma extends ComServidor {
  protected static final LocalDate HOJE = Datas.hoje();
  protected static final String TODO_DIA = "[1,2,3,4,5,6]";

  @BeforeEach
  void anos() {
    // Três anos, para o teste passar também na virada do ano.
    for (int a = HOJE.getYear() - 1; a <= HOJE.getYear() + 1; a++)
      dono.sql("INSERT INTO ano_letivo (ano, inicio, fim) VALUES (?, ?, ?)")
          .params(a, LocalDate.of(a, 1, 1), LocalDate.of(a, 12, 31))
          .update();
  }

  /** Aula de segunda a sábado, no livro Interchange 3. */
  protected long turma(String nome, long professor, String inicio, String fim) {
    dono.sql("UPDATE colaborador SET idiomas = '{Inglês}' WHERE tipo = 'PROFESSOR'").update();
    long id =
        dono.sql(
                """
                INSERT INTO turma (codigo, nome, emoji, idioma_id, ano, capacidade, horarios, situacao)
                SELECT 'T' || (SELECT count(*) FROM turma), ?, '', 1, ?, 10,
                  jsonb_agg(jsonb_build_object('dia', d::int, 'inicio', ?::text, 'fim', ?::text)), 'ATIVA'
                FROM jsonb_array_elements_text(?::jsonb) d RETURNING id
                """)
            .params(nome, HOJE.getYear() - 1, inicio, fim, TODO_DIA)
            .query(Long.class)
            .single();
    dono.sql(
            """
            INSERT INTO turma_ciclo (turma_id, ciclo, livro_id, professor_id, esquema_id, inicio)
            SELECT ?, 1, 4, ?, id, ? FROM esquema_avaliacao WHERE livro_id = 4 AND situacao = 'ATIVO'
            """)
        .params(id, professor, HOJE.minusDays(30))
        .update();
    return id;
  }

  protected long aluno(String nome, long turma) {
    long id =
        dono.sql(
                """
                INSERT INTO aluno (codigo, nome, nome_busca, nascimento, endereco, entrada, situacao,
                  exige_nivelamento)
                VALUES ('A' || (SELECT count(*) FROM aluno), ?, lower(?), '1990-01-01',
                  '{"cep":"","logradouro":"","numero":"","complemento":"","bairro":"","cidade":"","uf":""}',
                  '2026-01-01', 'ATIVO', false) RETURNING id
                """)
            .params(nome, nome)
            .query(Long.class)
            .single();
    entrar(id, turma);
    return id;
  }

  protected void entrar(long aluno, long turma) {
    dono.sql("INSERT INTO vinculo (turma_id, aluno_id, idioma_id, inicio) VALUES (?, ?, 1, ?)")
        .params(turma, aluno, HOJE.minusDays(30))
        .update();
    dono.sql("INSERT INTO vinculo_ciclo SELECT max(id), 1, 1 FROM vinculo").update();
  }
}
