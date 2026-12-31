-- Uma escola do maior tamanho previsto (D77): 1.000 alunos, 50 turmas, 10 professores e 50 pessoas
-- entrando, com um ano de aulas e notas. Tudo inventado.
INSERT INTO ano_letivo (ano, inicio, fim)
SELECT a, make_date(a, 1, 1), make_date(a, 12, 31)
FROM generate_series(extract(year FROM current_date)::int - 1, extract(year FROM current_date)::int + 1) a;

INSERT INTO colaborador (codigo, tipo, nome, admissao, cargo, idiomas)
SELECT 'C' || n, CASE WHEN n <= 10 THEN 'PROFESSOR' ELSE 'FUNCIONARIO' END, 'Carga ' || n, '2020-02-03',
  CASE WHEN n <= 10 THEN 'PROFESSOR' ELSE 'SECRETARIA' END,
  CASE WHEN n <= 10 THEN '{Inglês,Espanhol}'::text[] ELSE '{}' END
FROM generate_series(1, 50) n;
INSERT INTO usuario (colaborador_id, cargo, usuario, senha_hash, senha_desde, provisoria, preferencias)
SELECT c.id, CASE WHEN n <= 10 THEN 'PROFESSOR' WHEN n <= 14 THEN 'COORDENACAO' WHEN n <= 16 THEN 'DIRECAO'
    ELSE 'SECRETARIA' END, 'carga' || n, m.senha_hash, now(), false, m.preferencias
FROM generate_series(1, 50) n JOIN colaborador c ON c.codigo = 'C' || n,
  (SELECT senha_hash, preferencias FROM usuario WHERE cargo = 'DIRECAO') m;

INSERT INTO turma (codigo, nome, emoji, idioma_id, ano, capacidade, horarios, situacao)
SELECT 'L' || n, 'Turma ' || n, '', 1, extract(year FROM current_date)::int - 1, 25,
  jsonb_agg(jsonb_build_object('dia', d, 'inicio', to_char(7 + n % 12, 'FM00') || ':00',
    'fim', to_char(8 + n % 12, 'FM00') || ':00')), 'ATIVA'
FROM generate_series(1, 50) n, unnest(ARRAY[1 + n % 3, 4 + n % 3]) d GROUP BY n ORDER BY n;
INSERT INTO turma_ciclo (turma_id, ciclo, livro_id, professor_id, esquema_id, inicio)
SELECT t.id, 1, 1 + n % 4, c.id, e.id, current_date - 330
FROM generate_series(1, 50) n JOIN turma t ON t.codigo = 'L' || n
  JOIN colaborador c ON c.codigo = 'C' || 1 + n % 10
  JOIN esquema_avaliacao e ON e.livro_id = 1 + n % 4 AND e.situacao = 'ATIVO';

INSERT INTO aluno (codigo, nome, nome_busca, nascimento, telefone, endereco, entrada, situacao, exige_nivelamento)
SELECT 'CCA' || to_char(n, 'FM0000'), nome, lower(nome), date '1985-01-01' + n * 11, '61900000000',
  '{"cep":"","logradouro":"","numero":"","complemento":"","bairro":"","cidade":"","uf":""}',
  current_date - 330, 'ATIVO', false
FROM generate_series(1, 1000) n, LATERAL (SELECT (ARRAY['Ana','Bruno','Carla','Daniel','Elisa','Fabio',
  'Gabriela','Hugo','Irene','Jonas'])[1 + n % 10] || ' Exemplo ' || (ARRAY['Azul','Verde','Norte','Sul',
  'Leste'])[1 + n / 10 % 5] || ' ' || n AS nome) x;
INSERT INTO percurso
SELECT a.id, 0, 1, 1 + (1 + right(a.codigo, 4)::int % 50) % 4, 'EM_CURSO' FROM aluno a;
INSERT INTO responsavel (nome, telefone, email, endereco)
SELECT 'Responsável ' || n, '61900000000', '',
  '{"cep":"","logradouro":"","numero":"","complemento":"","bairro":"","cidade":"","uf":""}'
FROM generate_series(1, 600) n;
INSERT INTO aluno_responsavel
SELECT a.id, 0, r.id, 'MAE', true, true
FROM (SELECT id, row_number() OVER (ORDER BY id) n FROM aluno) a
  JOIN (SELECT id, row_number() OVER (ORDER BY id) n FROM responsavel) r ON r.n = 1 + a.n % 600;
INSERT INTO vinculo (turma_id, aluno_id, idioma_id, inicio)
SELECT t.id, a.id, 1, current_date - 330
FROM aluno a JOIN turma t ON t.codigo = 'L' || 1 + right(a.codigo, 4)::int % 50;
INSERT INTO vinculo_ciclo SELECT id, 1, 1 FROM vinculo;

-- Um ano de aulas: as de hoje ficam por fazer, para o ensaio registrar.
INSERT INTO aula (turma_id, ciclo, data, conteudo, atividades, observacao, tarefa, tarefa_unidade, por, em)
SELECT t.id, 1, d::date, 'Unidade ' || 1 + extract(week FROM d)::int % 16 || ': conversa e leitura',
  'Exercícios em dupla', '', 'Páginas do workbook', 1 + extract(week FROM d)::int % 16, 'Carga', d
FROM turma t, generate_series(current_date - 329, current_date - 1, '1 day') d
WHERE t.horarios @> jsonb_build_array(jsonb_build_object('dia', extract(dow FROM d)::int));
INSERT INTO presenca
SELECT a.id, v.aluno_id, CASE WHEN (a.id * 3 + v.aluno_id) % 11 = 0 THEN 'AUSENTE' ELSE 'PRESENTE' END, ''
FROM aula a JOIN vinculo v USING (turma_id);
INSERT INTO entrega
SELECT p.aula_id, p.aluno_id, CASE (p.aula_id + p.aluno_id) % 6 WHEN 0 THEN 'NAO_FEZ' WHEN 1 THEN 'PARTE'
  ELSE 'FEZ' END FROM presenca p WHERE p.situacao = 'PRESENTE';

-- As seis primeiras provas de cada turma, menos o critério que sai das tarefas.
INSERT INTO avaliacao_turma (turma_id, ciclo, prova, criterio, nome, descricao, maximo, peso, professor_id)
SELECT t.turma_id, 1, 1 + (p - 1) * e.unidades_por_prova || '-' || p * e.unidades_por_prova, c.nome, c.nome, '',
  c.pontos, c.pontos, t.professor_id
FROM turma_ciclo t JOIN esquema_avaliacao e ON e.id = t.esquema_id
  JOIN criterio c ON c.esquema_id = e.id AND NOT c.tarefas, generate_series(1, 6) p;
INSERT INTO nota
SELECT a.id, v.aluno_id, 0, round(a.maximo * (0.45 + (a.id * 7 + v.aluno_id * 13) % 55 / 100.0), 1),
  current_date - 30
FROM avaliacao_turma a JOIN vinculo v USING (turma_id);

INSERT INTO plano (turma_id, data, conteudo, objetivos, atividades, material, situacao, por, em)
SELECT turma_id, data, conteudo, 'Conversar sobre o tema', atividades, '', 'REGISTRADO', 'Carga', em FROM aula;
INSERT INTO comunicado (titulo, conteudo, publicacao, prioridade, autor_id, por)
SELECT 'Recado ' || n, repeat('Texto do recado. ', 12), current_date - n * 3, 'NORMAL', u.id, 'Carga 15'
FROM generate_series(1, 100) n, usuario u WHERE u.usuario = 'carga15';
INSERT INTO solicitacao (tipo, setor, paginas, assunto, detalhe, urgente, situacao, autor_id, por, em)
SELECT 'OUTRO', 'SECRETARIA', '', 'Pedido ' || n, 'Detalhe do pedido', false,
  CASE WHEN n > 580 THEN 'ABERTA' ELSE 'CONCLUIDA' END, c.id, c.nome, now() - n * interval '9 hours'
FROM generate_series(1, 600) n JOIN colaborador c ON c.codigo = 'C' || 1 + n % 10;
INSERT INTO passo_solicitacao (solicitacao_id, em, por, acao, texto)
SELECT id, em, por, 'ABERTA', '' FROM solicitacao;
INSERT INTO ponto_champions (turma_id, semana, criterio_id, quantidade, pontos, por, em)
SELECT t.id, s::date, c.id, 1 + (t.id + c.id) % 9, c.pontos, 'Carga', s
FROM turma t, criterio_champions c,
  generate_series(date_trunc('week', current_date) - interval '40 weeks', date_trunc('week', current_date), '7 days') s
WHERE c.origem IS NULL;
INSERT INTO movimento (ficha, ficha_id, tipo, por, em)
SELECT 'ALUNO', id, 'ALTERACAO', 'Carga', now() - n * interval '20 days' FROM aluno, generate_series(1, 10) n;
INSERT INTO auditoria (usuario_id, cargo, em, acao, modulo, registro_tipo, registro_id, texto, aparelho)
SELECT u.id, 'SECRETARIA', now() - n * interval '4 minutes', 'CONSULTOU', 'alunos', 'aluno', n % 1000, '', 'Teste'
FROM generate_series(1, 100000) n, usuario u WHERE u.usuario = 'carga20';
ANALYZE;
