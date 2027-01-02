-- Conversation Club, e quanto cada forma de pontuar vale no CCA Champions.

CREATE TABLE criterio_champions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome text NOT NULL CHECK (nome <> ''),
  pontos int NOT NULL CHECK (pontos BETWEEN 1 AND 1000),
  origem text UNIQUE CHECK (origem IN ('PRESENCA','VENCEDOR','THEMATIC')) -- vazia: lançada à mão
);
INSERT INTO criterio_champions (nome, pontos, origem) VALUES
  ('Presença | Conversation Club', 10, 'PRESENCA'),
  ('Vencedor Dinâmica | Conversation Club', 5, 'VENCEDOR'),
  ('Apresentação | Thematic Class', 5, 'THEMATIC');

CREATE TABLE encontro (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  data date NOT NULL,
  inicio text NOT NULL, fim text NOT NULL CHECK (fim > inicio),
  tema text NOT NULL CHECK (length(tema) <= 80),
  idioma_id bigint NOT NULL REFERENCES idioma,
  professor_id bigint NOT NULL REFERENCES colaborador,
  -- valores do dia em que a primeira presença foi marcada; vazios enquanto não há nenhuma
  pontos_presenca int, pontos_vencedor int,
  por text NOT NULL, em timestamptz NOT NULL,
  versao int NOT NULL DEFAULT 0,
  CHECK ((pontos_presenca IS NULL) = (pontos_vencedor IS NULL))
);
CREATE INDEX encontro_professor_ix ON encontro (professor_id, data);

CREATE TABLE presenca_no_clube (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, -- na ordem em que foram marcados
  encontro_id bigint NOT NULL REFERENCES encontro ON DELETE CASCADE,
  aluno_id bigint NOT NULL REFERENCES aluno,
  turma_id bigint NOT NULL REFERENCES turma, -- quem muda de turma depois não leva os pontos junto
  venceu boolean NOT NULL,
  UNIQUE (encontro_id, aluno_id)
);
CREATE INDEX presenca_no_clube_aluno_ix ON presenca_no_clube (aluno_id);
