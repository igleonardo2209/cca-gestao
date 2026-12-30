-- Aulas dadas, chamada, conferência da tarefa, correções e reposições.

CREATE TABLE aula ( -- existe quando a chamada foi salva; duas aulas no mesmo dia são uma só
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turma_id bigint NOT NULL, ciclo int NOT NULL, -- o livro em que a turma estava
  data date NOT NULL,
  conteudo text NOT NULL, atividades text NOT NULL, observacao text NOT NULL,
  paginas jsonb, -- do livro, feitas na aula
  tarefa text NOT NULL, tarefa_paginas jsonb, tarefa_unidade int CHECK (tarefa_unidade > 0),
  por text NOT NULL, em timestamptz NOT NULL,
  versao int NOT NULL DEFAULT 0,
  UNIQUE (turma_id, data),
  FOREIGN KEY (turma_id, ciclo) REFERENCES turma_ciclo
);

CREATE TABLE presenca (
  aula_id bigint REFERENCES aula, aluno_id bigint REFERENCES aluno,
  situacao text NOT NULL CHECK (situacao IN ('PRESENTE','AUSENTE','JUSTIFICADO')),
  justificativa text NOT NULL,
  PRIMARY KEY (aula_id, aluno_id),
  CHECK ((situacao = 'JUSTIFICADO') = (justificativa <> ''))
);
CREATE INDEX presenca_aluno_ix ON presenca (aluno_id);

CREATE TABLE entrega ( -- conferência da tarefa passada nesta aula
  aula_id bigint REFERENCES aula, aluno_id bigint REFERENCES aluno,
  situacao text NOT NULL CHECK (situacao IN ('FEZ','PARTE','NAO_FEZ')),
  PRIMARY KEY (aula_id, aluno_id)
);

CREATE TABLE correcao (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  aula_id bigint NOT NULL REFERENCES aula,
  mudancas jsonb NOT NULL, motivo text NOT NULL,
  situacao text NOT NULL CHECK (situacao IN ('PENDENTE','APROVADA','RECUSADA')),
  por_id bigint NOT NULL REFERENCES colaborador, por text NOT NULL, em timestamptz NOT NULL,
  decidida_por text,
  versao int NOT NULL DEFAULT 0,
  CHECK ((situacao = 'PENDENTE') = (decidida_por IS NULL))
);
CREATE INDEX correcao_aula_ix ON correcao (aula_id);
CREATE UNIQUE INDEX correcao_pendente_uk ON correcao (aula_id) WHERE situacao = 'PENDENTE';

CREATE TABLE reposicao (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  aluno_id bigint NOT NULL REFERENCES aluno,
  turma_id bigint NOT NULL, data_falta date NOT NULL,
  professor_id bigint NOT NULL REFERENCES colaborador,
  data date NOT NULL CHECK (data >= data_falta),
  inicio text NOT NULL, fim text NOT NULL CHECK (fim > inicio),
  situacao text NOT NULL CHECK (situacao IN ('MARCADA','FEITA','FALTOU')),
  feito text NOT NULL, por text NOT NULL, em timestamptz NOT NULL,
  versao int NOT NULL DEFAULT 0,
  FOREIGN KEY (turma_id, data_falta) REFERENCES aula (turma_id, data)
);
-- A mesma falta não é reposta duas vezes.
CREATE UNIQUE INDEX reposicao_uk ON reposicao (turma_id, data_falta, aluno_id)
  WHERE situacao <> 'FALTOU';
CREATE INDEX reposicao_aluno_ix ON reposicao (aluno_id);
CREATE INDEX reposicao_professor_ix ON reposicao (professor_id, data);
