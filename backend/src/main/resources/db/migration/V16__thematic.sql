-- Thematic Class: o dia, o tema, as unidades e os quatro critérios de cada aluno.

CREATE TABLE thematic (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turma_id bigint NOT NULL REFERENCES turma,
  ciclo int, -- o livro, fixado na primeira nota; antes disso vale o do dia
  data date NOT NULL,
  tema text NOT NULL CHECK (length(tema) <= 80),
  provas text[] NOT NULL, -- unidades que recebem a nota, como '1-2'
  pontos int, -- quanto cada apresentação dá no Champions, fixado na primeira nota
  por text NOT NULL, em timestamptz NOT NULL,
  versao int NOT NULL DEFAULT 0,
  UNIQUE (turma_id, data),
  FOREIGN KEY (turma_id, ciclo) REFERENCES turma_ciclo,
  CHECK ((ciclo IS NULL) = (pontos IS NULL))
);

CREATE TABLE nota_thematic ( -- a soma fica em nota, de onde sai o boletim
  thematic_id bigint REFERENCES thematic, aluno_id bigint REFERENCES aluno,
  fala numeric(5,2) NOT NULL CHECK (fala >= 0),
  desenvoltura numeric(5,2) NOT NULL CHECK (desenvoltura >= 0),
  criatividade numeric(5,2) NOT NULL CHECK (criatividade >= 0),
  capricho numeric(5,2) NOT NULL CHECK (capricho >= 0),
  PRIMARY KEY (thematic_id, aluno_id)
);
CREATE INDEX nota_thematic_aluno_ix ON nota_thematic (aluno_id);

-- A avaliação que veio de uma Thematic Class só muda por ela.
ALTER TABLE avaliacao_turma ADD COLUMN thematic_id bigint REFERENCES thematic;
CREATE UNIQUE INDEX avaliacao_thematic_uk ON avaliacao_turma (thematic_id, prova);
