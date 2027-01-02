-- Idiomas, níveis, livros e a forma de avaliação de cada um, com o que a escola já usa.

CREATE TABLE idioma (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome text NOT NULL UNIQUE,
  niveis text[] NOT NULL CHECK (cardinality(niveis) BETWEEN 1 AND 20), -- na ordem em que se avança
  ordem int NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  versao int NOT NULL DEFAULT 0
);

CREATE TABLE livro ( -- concluir um livro dá certificado
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome text NOT NULL CHECK (nome <> ''),
  colecao text NOT NULL CHECK (colecao <> ''),
  idioma_id bigint NOT NULL REFERENCES idioma,
  nivel text, -- um dos níveis do idioma; vários livros podem estar no mesmo
  publico text NOT NULL CHECK (publico IN ('GERAL','INFANTIL')),
  editora text NOT NULL DEFAULT '',
  descricao text NOT NULL DEFAULT '',
  paginas int CHECK (paginas BETWEEN 1 AND 2000), -- para o andamento das turmas
  proximo_id bigint, -- sequência da escola, inclusive entre coleções
  disponivel boolean NOT NULL DEFAULT true, -- pode ser escolhido em turma nova
  versao int NOT NULL DEFAULT 0,
  UNIQUE (id, idioma_id),
  FOREIGN KEY (proximo_id, idioma_id) REFERENCES livro (id, idioma_id),
  CHECK (proximo_id <> id)
);
CREATE UNIQUE INDEX livro_nome ON livro (idioma_id, lower(nome));
CREATE INDEX livro_proximo ON livro (proximo_id);

-- Forma de avaliação de um livro. Nunca é reescrita: mudar cria outra versão, e a turma segue com a dela.
CREATE TABLE esquema_avaliacao (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  livro_id bigint NOT NULL REFERENCES livro,
  versao int NOT NULL,
  situacao text NOT NULL CHECK (situacao IN ('RASCUNHO','ATIVO','SUBSTITUIDO')),
  unidades int CHECK (unidades BETWEEN 1 AND 60),
  unidades_por_prova int CHECK (unidades_por_prova BETWEEN 1 AND 60),
  media_minima numeric(5,2) NOT NULL CHECK (media_minima > 0 AND media_minima <= 100),
  UNIQUE (id, livro_id),
  CHECK (unidades_por_prova <= unidades),
  CHECK (situacao = 'RASCUNHO' OR (unidades IS NOT NULL AND unidades_por_prova IS NOT NULL))
);
CREATE UNIQUE INDEX esquema_ativo ON esquema_avaliacao (livro_id) WHERE situacao = 'ATIVO';
CREATE UNIQUE INDEX esquema_rascunho ON esquema_avaliacao (livro_id) WHERE situacao = 'RASCUNHO';
CREATE UNIQUE INDEX esquema_versao ON esquema_avaliacao (livro_id, versao) WHERE situacao <> 'RASCUNHO';

CREATE TABLE criterio (
  esquema_id bigint REFERENCES esquema_avaliacao,
  ordem int CHECK (ordem >= 0),
  nome text NOT NULL CHECK (nome <> ''),
  pontos numeric(5,2) CHECK (pontos > 0 AND pontos <= 100), -- vazio quando cada prova tem os seus
  minimo numeric(5,2) CHECK (minimo > 0), -- abaixo disto é recuperação, mesmo com o total acima da média
  livre boolean NOT NULL, -- quem divide os pontos é o professor, na turma
  tarefas boolean NOT NULL, -- a nota sai das tarefas de casa
  PRIMARY KEY (esquema_id, ordem),
  CHECK (minimo <= pontos)
);
CREATE UNIQUE INDEX criterio_nome ON criterio (esquema_id, lower(nome));
CREATE UNIQUE INDEX criterio_tarefas ON criterio (esquema_id) WHERE tarefas;

-- Só quando cada prova tem os próprios valores (D50).
CREATE TABLE criterio_prova (
  esquema_id bigint,
  prova int CHECK (prova >= 0),
  criterio int,
  pontos numeric(5,2) CHECK (pontos > 0 AND pontos <= 100),
  minimo numeric(5,2) CHECK (minimo > 0),
  PRIMARY KEY (esquema_id, prova, criterio),
  FOREIGN KEY (esquema_id, criterio) REFERENCES criterio (esquema_id, ordem),
  CHECK (minimo <= coalesce(pontos, 100))
);

-- Última barreira: nenhuma prova de avaliação em uso deixa de somar 100. Com critério livre, sobra o que dividir.
CREATE FUNCTION exigir_total_100() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  alvo bigint;
BEGIN
  IF TG_TABLE_NAME = 'esquema_avaliacao' THEN alvo := NEW.id;
  ELSIF TG_OP = 'DELETE' THEN alvo := OLD.esquema_id;
  ELSE alvo := NEW.esquema_id;
  END IF;
  IF EXISTS (
    SELECT 1 FROM esquema_avaliacao e
    CROSS JOIN LATERAL generate_series(0, ceil(e.unidades::numeric / e.unidades_por_prova)::int - 1) p
    CROSS JOIN LATERAL (
      SELECT coalesce(sum(coalesce(cp.pontos, c.pontos)), 0) AS total, coalesce(bool_or(c.livre), false) AS livre,
        bool_or(NOT c.livre AND cp.pontos IS NULL AND c.pontos IS NULL) AS falta
      FROM criterio c
      LEFT JOIN criterio_prova cp ON cp.esquema_id = c.esquema_id AND cp.criterio = c.ordem AND cp.prova = p
      WHERE c.esquema_id = e.id
    ) s
    WHERE e.id = alvo AND e.situacao <> 'RASCUNHO'
      AND (s.falta IS NOT FALSE OR CASE WHEN s.livre THEN s.total <= 0 OR s.total >= 100 ELSE s.total <> 100 END)
  ) THEN
    RAISE EXCEPTION 'há prova do esquema % que não soma 100', alvo USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER esquema_total_100 AFTER INSERT OR UPDATE ON esquema_avaliacao
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION exigir_total_100();
CREATE CONSTRAINT TRIGGER criterio_total_100 AFTER INSERT OR UPDATE OR DELETE ON criterio
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION exigir_total_100();
CREATE CONSTRAINT TRIGGER criterio_prova_total_100 AFTER INSERT OR UPDATE OR DELETE ON criterio_prova
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION exigir_total_100();

-- ───────────── O que a escola usa hoje ─────────────
INSERT INTO idioma (id, nome, niveis, ordem) OVERRIDING SYSTEM VALUE VALUES
  (1, 'Inglês', '{Pre-A1,A1,A2,B1,B2,C1,C2}', 0),
  (2, 'Espanhol', '{A1,A2,B1,B2,C1,C2}', 1);

INSERT INTO livro (id, nome, colecao, idioma_id, nivel, publico, proximo_id, disponivel) OVERRIDING SYSTEM VALUE VALUES
  (1, 'Interchange Intro', 'Interchange', 1, 'A1', 'GERAL', 2, true),
  (2, 'Interchange 1', 'Interchange', 1, 'A2', 'GERAL', 3, true),
  (3, 'Interchange 2', 'Interchange', 1, 'B1', 'GERAL', 4, true),
  (4, 'Interchange 3', 'Interchange', 1, 'B1', 'GERAL', 5, true),
  (5, 'Passages 1', 'Passages', 1, 'B2', 'GERAL', 6, true),
  (6, 'Passages 2', 'Passages', 1, 'C1', 'GERAL', NULL, true),
  (7, 'Guess What I', 'Guess What', 1, 'Pre-A1', 'INFANTIL', 10, true),
  (10, 'Guess What II', 'Guess What', 1, 'A1', 'INFANTIL', 11, true),
  (11, 'Guess What III', 'Guess What', 1, 'A1', 'INFANTIL', NULL, true),
  (8, 'Global Changer Starter', 'Global Changer', 1, 'Pre-A1', 'INFANTIL', 12, true),
  (12, 'Global Changer I', 'Global Changer', 1, 'A1', 'INFANTIL', 13, true),
  (13, 'Global Changer II', 'Global Changer', 1, 'A2', 'INFANTIL', NULL, true),
  (9, 'Espacio Joven A1', 'Espacio Joven', 2, 'A1', 'GERAL', 14, true),
  (14, 'Espacio Joven A2.1', 'Espacio Joven', 2, 'A2', 'GERAL', 15, true),
  (15, 'Espacio Joven A2.2', 'Espacio Joven', 2, 'A2', 'GERAL', 16, true),
  (16, 'Espacio Joven B1.1', 'Espacio Joven', 2, 'B1', 'GERAL', 17, true),
  (17, 'Espacio Joven B1.2', 'Espacio Joven', 2, 'B1', 'GERAL', NULL, true),
  (18, 'Pippa and Pop I', 'Pippa and Pop', 1, 'Pre-A1', 'INFANTIL', 19, true),
  (19, 'Pippa and Pop II', 'Pippa and Pop', 1, 'Pre-A1', 'INFANTIL', 20, true),
  (20, 'Pippa and Pop III', 'Pippa and Pop', 1, 'Pre-A1', 'INFANTIL', NULL, true),
  (21, 'Livro a definir', 'Livro a definir', 1, NULL, 'GERAL', NULL, false),
  (22, 'Livro a definir', 'Livro a definir', 2, NULL, 'GERAL', NULL, false);

INSERT INTO esquema_avaliacao (id, livro_id, versao, situacao, unidades, unidades_por_prova, media_minima)
OVERRIDING SYSTEM VALUE VALUES
  (1, 1, 1, 'ATIVO', 16, 2, 60),
  (2, 2, 1, 'ATIVO', 16, 2, 60),
  (3, 3, 1, 'ATIVO', 16, 2, 60),
  (4, 4, 1, 'ATIVO', 16, 2, 60),
  (5, 5, 1, 'ATIVO', 12, 1, 60),
  (6, 6, 1, 'ATIVO', 12, 1, 60),
  (7, 7, 1, 'ATIVO', 8, 1, 60),
  (8, 10, 1, 'ATIVO', 8, 1, 60),
  (9, 11, 1, 'ATIVO', 8, 1, 60),
  (10, 8, 1, 'ATIVO', 8, 1, 60),
  (11, 12, 1, 'ATIVO', 8, 1, 60),
  (12, 13, 1, 'ATIVO', 8, 1, 60),
  (13, 9, 1, 'ATIVO', 6, 1, 60),
  (14, 14, 1, 'ATIVO', 6, 1, 60),
  (15, 15, 1, 'ATIVO', 6, 1, 60),
  (16, 16, 1, 'ATIVO', 6, 1, 60),
  (17, 17, 1, 'ATIVO', 6, 1, 60),
  (18, 18, 1, 'ATIVO', 9, 1, 60),
  (19, 19, 1, 'ATIVO', 9, 1, 60),
  (20, 20, 1, 'ATIVO', 9, 1, 60);

INSERT INTO criterio (esquema_id, ordem, nome, pontos, minimo, livre, tarefas) VALUES
  (1, 0, 'Prova escrita', 25, 16, false, false),
  (1, 1, 'Prova oral', 25, NULL, false, false),
  (1, 2, 'Thematic Class', 20, NULL, false, false),
  (1, 3, 'Workbook', 15, NULL, false, true),
  (1, 4, 'Participação', 15, NULL, false, false),
  (2, 0, 'Prova escrita', 25, 16, false, false),
  (2, 1, 'Prova oral', 25, NULL, false, false),
  (2, 2, 'Thematic Class', 20, NULL, false, false),
  (2, 3, 'Workbook', 15, NULL, false, true),
  (2, 4, 'Participação', 15, NULL, false, false),
  (3, 0, 'Prova escrita', 25, 16, false, false),
  (3, 1, 'Prova oral', 25, NULL, false, false),
  (3, 2, 'Thematic Class', 20, NULL, false, false),
  (3, 3, 'Workbook', 15, NULL, false, true),
  (3, 4, 'Participação', 15, NULL, false, false),
  (4, 0, 'Prova escrita', 25, 16, false, false),
  (4, 1, 'Prova oral', 25, NULL, false, false),
  (4, 2, 'Thematic Class', 20, NULL, false, false),
  (4, 3, 'Workbook', 15, NULL, false, true),
  (4, 4, 'Participação', 15, NULL, false, false),
  (5, 0, 'Prova escrita', 50, 20, false, false),
  (5, 1, 'Prova oral', 25, NULL, false, false),
  (5, 2, 'Thematic Class', 10, NULL, false, false),
  (5, 3, 'Workbook', 10, NULL, false, true),
  (5, 4, 'Participação', 5, NULL, false, false),
  (6, 0, 'Prova escrita', 50, 20, false, false),
  (6, 1, 'Prova oral', 25, NULL, false, false),
  (6, 2, 'Thematic Class', 10, NULL, false, false),
  (6, 3, 'Workbook', 10, NULL, false, true),
  (6, 4, 'Participação', 5, NULL, false, false),
  (7, 0, 'Prova escrita', 20, 8, false, false),
  (7, 1, 'Thematic Class', 30, NULL, false, false),
  (7, 2, 'Workbook', 30, NULL, false, true),
  (7, 3, 'Participação', 20, NULL, false, false),
  (8, 0, 'Prova escrita', 20, 8, false, false),
  (8, 1, 'Thematic Class', 30, NULL, false, false),
  (8, 2, 'Workbook', 30, NULL, false, true),
  (8, 3, 'Participação', 20, NULL, false, false),
  (9, 0, 'Prova escrita', 20, 8, false, false),
  (9, 1, 'Thematic Class', 30, NULL, false, false),
  (9, 2, 'Workbook', 30, NULL, false, true),
  (9, 3, 'Participação', 20, NULL, false, false),
  (10, 0, 'Prova escrita', 60, 24, false, false),
  (10, 1, 'Thematic Class', 10, NULL, false, false),
  (10, 2, 'Workbook', 20, NULL, false, true),
  (10, 3, 'Participação', 10, NULL, false, false),
  (11, 0, 'Prova escrita', 60, 24, false, false),
  (11, 1, 'Thematic Class', 10, NULL, false, false),
  (11, 2, 'Workbook', 20, NULL, false, true),
  (11, 3, 'Participação', 10, NULL, false, false),
  (12, 0, 'Prova escrita', 60, 24, false, false),
  (12, 1, 'Thematic Class', 10, NULL, false, false),
  (12, 2, 'Workbook', 20, NULL, false, true),
  (12, 3, 'Participação', 10, NULL, false, false),
  (13, 0, 'Prova escrita', NULL, NULL, false, false),
  (13, 1, 'Thematic Class', NULL, NULL, false, false),
  (13, 2, 'Libro de ejercicios', NULL, NULL, false, true),
  (13, 3, 'Participação', NULL, NULL, false, false),
  (14, 0, 'Prova escrita', NULL, NULL, false, false),
  (14, 1, 'Thematic Class', NULL, NULL, false, false),
  (14, 2, 'Libro de ejercicios', NULL, NULL, false, true),
  (14, 3, 'Participação', NULL, NULL, false, false),
  (15, 0, 'Prova escrita', NULL, NULL, false, false),
  (15, 1, 'Thematic Class', NULL, NULL, false, false),
  (15, 2, 'Libro de ejercicios', NULL, NULL, false, true),
  (15, 3, 'Participação', NULL, NULL, false, false),
  (16, 0, 'Prova escrita', NULL, NULL, false, false),
  (16, 1, 'Thematic Class', NULL, NULL, false, false),
  (16, 2, 'Libro de ejercicios', NULL, NULL, false, true),
  (16, 3, 'Participação', NULL, NULL, false, false),
  (17, 0, 'Prova escrita', NULL, NULL, false, false),
  (17, 1, 'Thematic Class', NULL, NULL, false, false),
  (17, 2, 'Libro de ejercicios', NULL, NULL, false, true),
  (17, 3, 'Participação', NULL, NULL, false, false),
  (18, 0, 'Participação', 20, NULL, false, false),
  (18, 1, 'Comportamento', 40, NULL, false, false),
  (18, 2, 'Workbook', 30, NULL, false, true),
  (18, 3, 'Atividade extra', 10, NULL, false, false),
  (19, 0, 'Participação', 20, NULL, false, false),
  (19, 1, 'Comportamento', 40, NULL, false, false),
  (19, 2, 'Workbook', 30, NULL, false, true),
  (19, 3, 'Atividade extra', 10, NULL, false, false),
  (20, 0, 'Participação', 20, NULL, false, false),
  (20, 1, 'Comportamento', 40, NULL, false, false),
  (20, 2, 'Workbook', 30, NULL, false, true),
  (20, 3, 'Atividade extra', 10, NULL, false, false);

INSERT INTO criterio_prova (esquema_id, prova, criterio, pontos, minimo) VALUES
  (13, 0, 0, 58, 23.2),
  (13, 0, 1, 20, NULL),
  (13, 0, 2, 12, NULL),
  (13, 0, 3, 10, NULL),
  (13, 1, 0, 67, 26.8),
  (13, 1, 1, 20, NULL),
  (13, 1, 2, 7, NULL),
  (13, 1, 3, 6, NULL),
  (13, 2, 0, 55, 22),
  (13, 2, 1, 20, NULL),
  (13, 2, 2, 13, NULL),
  (13, 2, 3, 12, NULL),
  (13, 3, 0, 40, 16),
  (13, 3, 1, 20, NULL),
  (13, 3, 2, 21, NULL),
  (13, 3, 3, 19, NULL),
  (13, 4, 0, 54, 21.6),
  (13, 4, 1, 20, NULL),
  (13, 4, 2, 14, NULL),
  (13, 4, 3, 12, NULL),
  (13, 5, 0, 47, 18.8),
  (13, 5, 1, 20, NULL),
  (13, 5, 2, 17, NULL),
  (13, 5, 3, 16, NULL),
  (14, 0, 0, 62, 24.8),
  (14, 0, 1, 20, NULL),
  (14, 0, 2, 10, NULL),
  (14, 0, 3, 8, NULL),
  (14, 1, 0, 55, 22),
  (14, 1, 1, 20, NULL),
  (14, 1, 2, 13, NULL),
  (14, 1, 3, 12, NULL),
  (14, 2, 0, 53, 21.2),
  (14, 2, 1, 20, NULL),
  (14, 2, 2, 14, NULL),
  (14, 2, 3, 13, NULL),
  (14, 3, 0, 55, 22),
  (14, 3, 1, 20, NULL),
  (14, 3, 2, 13, NULL),
  (14, 3, 3, 12, NULL),
  (14, 4, 0, 55, 22),
  (14, 4, 1, 20, NULL),
  (14, 4, 2, 13, NULL),
  (14, 4, 3, 12, NULL),
  (14, 5, 0, 51, 20.4),
  (14, 5, 1, 20, NULL),
  (14, 5, 2, 15, NULL),
  (14, 5, 3, 14, NULL),
  (15, 0, 0, 49, 19.6),
  (15, 0, 1, 20, NULL),
  (15, 0, 2, 16, NULL),
  (15, 0, 3, 15, NULL),
  (15, 1, 0, 71, 28.4),
  (15, 1, 1, 20, NULL),
  (15, 1, 2, 5, NULL),
  (15, 1, 3, 4, NULL),
  (15, 2, 0, 52, 20.8),
  (15, 2, 1, 20, NULL),
  (15, 2, 2, 15, NULL),
  (15, 2, 3, 13, NULL),
  (15, 3, 0, 44, 17.6),
  (15, 3, 1, 20, NULL),
  (15, 3, 2, 19, NULL),
  (15, 3, 3, 17, NULL),
  (15, 4, 0, 41, 16.4),
  (15, 4, 1, 20, NULL),
  (15, 4, 2, 20, NULL),
  (15, 4, 3, 19, NULL),
  (15, 5, 0, 51, 20.4),
  (15, 5, 1, 20, NULL),
  (15, 5, 2, 15, NULL),
  (15, 5, 3, 14, NULL),
  (16, 0, 0, 43, 17.2),
  (16, 0, 1, 20, NULL),
  (16, 0, 2, 19, NULL),
  (16, 0, 3, 18, NULL),
  (16, 1, 0, 43, 17.2),
  (16, 1, 1, 20, NULL),
  (16, 1, 2, 19, NULL),
  (16, 1, 3, 18, NULL),
  (16, 2, 0, 49, 19.6),
  (16, 2, 1, 20, NULL),
  (16, 2, 2, 16, NULL),
  (16, 2, 3, 15, NULL),
  (16, 3, 0, 43, 17.2),
  (16, 3, 1, 20, NULL),
  (16, 3, 2, 19, NULL),
  (16, 3, 3, 18, NULL),
  (16, 4, 0, 44, 17.6),
  (16, 4, 1, 20, NULL),
  (16, 4, 2, 19, NULL),
  (16, 4, 3, 17, NULL),
  (16, 5, 0, 65, 26),
  (16, 5, 1, 20, NULL),
  (16, 5, 2, 8, NULL),
  (16, 5, 3, 7, NULL),
  (17, 0, 0, 45, 18),
  (17, 0, 1, 20, NULL),
  (17, 0, 2, 18, NULL),
  (17, 0, 3, 17, NULL),
  (17, 1, 0, 46, 18.4),
  (17, 1, 1, 20, NULL),
  (17, 1, 2, 18, NULL),
  (17, 1, 3, 16, NULL),
  (17, 2, 0, 51, 20.4),
  (17, 2, 1, 20, NULL),
  (17, 2, 2, 15, NULL),
  (17, 2, 3, 14, NULL),
  (17, 3, 0, 56, 22.4),
  (17, 3, 1, 20, NULL),
  (17, 3, 2, 13, NULL),
  (17, 3, 3, 11, NULL),
  (17, 4, 0, 55, 22),
  (17, 4, 1, 20, NULL),
  (17, 4, 2, 13, NULL),
  (17, 4, 3, 12, NULL),
  (17, 5, 0, 50, 20),
  (17, 5, 1, 20, NULL),
  (17, 5, 2, 16, NULL),
  (17, 5, 3, 14, NULL);

SELECT setval(pg_get_serial_sequence('idioma', 'id'), (SELECT max(id) FROM idioma)),
  setval(pg_get_serial_sequence('livro', 'id'), (SELECT max(id) FROM livro)),
  setval(pg_get_serial_sequence('esquema_avaliacao', 'id'), (SELECT max(id) FROM esquema_avaliacao));
