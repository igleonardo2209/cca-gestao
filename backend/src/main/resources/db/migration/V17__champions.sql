-- CCA Champions: formas de pontuar criadas pela escola e pontos lançados à mão, por semana.
-- Os da Conversation Club e da Thematic Class não ficam aqui: são calculados a cada leitura.

-- A forma removida some das telas, mas os pontos antigos ainda apontam para ela.
ALTER TABLE criterio_champions ADD COLUMN removido boolean NOT NULL DEFAULT false,
  ADD CHECK (length(nome) <= 60), ADD CHECK (origem IS NULL OR NOT removido);

CREATE TABLE ponto_champions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turma_id bigint NOT NULL REFERENCES turma,
  semana date NOT NULL CHECK (extract(isodow FROM semana) = 1),
  criterio_id bigint NOT NULL REFERENCES criterio_champions,
  quantidade int NOT NULL CHECK (quantidade BETWEEN 1 AND 999),
  pontos int NOT NULL, -- valor da forma de pontuar no dia do primeiro lançamento
  por text NOT NULL, em timestamptz NOT NULL,
  versao int NOT NULL DEFAULT 0,
  UNIQUE (turma_id, semana, criterio_id)
);

CREATE TABLE aluno_no_champions ( -- vazia quando só a quantidade foi informada
  ponto_id bigint REFERENCES ponto_champions, aluno_id bigint REFERENCES aluno,
  PRIMARY KEY (ponto_id, aluno_id)
);
CREATE INDEX aluno_no_champions_ix ON aluno_no_champions (aluno_id);
