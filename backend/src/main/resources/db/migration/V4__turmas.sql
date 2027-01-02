-- Ano letivo, turmas, quem está em cada uma e substituições.

CREATE TABLE ano_letivo (
  ano int PRIMARY KEY CHECK (ano BETWEEN 2000 AND 2999),
  inicio date NOT NULL, fim date NOT NULL,
  versao int NOT NULL DEFAULT 0,
  CHECK (inicio < fim),
  CHECK (extract(year FROM inicio) = ano AND extract(year FROM fim) = ano)
);

CREATE TABLE turma ( -- permanente: muda de livro e só encerra no fim do curso
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo text NOT NULL UNIQUE,
  nome text NOT NULL CHECK (nome <> ''), emoji text NOT NULL,
  idioma_id bigint NOT NULL REFERENCES idioma,
  ano int NOT NULL REFERENCES ano_letivo, -- em que começou
  capacidade int NOT NULL CHECK (capacidade BETWEEN 1 AND 100),
  horarios jsonb NOT NULL CHECK (jsonb_array_length(horarios) > 0),
  situacao text NOT NULL CHECK (situacao IN ('ATIVA','ENCERRADA')),
  meta_paginas int CHECK (meta_paginas BETWEEN 1 AND 100), -- por aula
  versao int NOT NULL DEFAULT 0,
  UNIQUE (id, idioma_id)
);
CREATE UNIQUE INDEX turma_nome_uk ON turma (lower(nome)) WHERE situacao = 'ATIVA';
-- U+FE0F é um sinal invisível: com ou sem ele, o desenho é o mesmo.
CREATE UNIQUE INDEX turma_emoji_uk ON turma (replace(emoji, U&'\FE0F', ''))
  WHERE situacao = 'ATIVA' AND emoji <> '';

CREATE TABLE turma_ciclo ( -- cada livro que a turma fez; o de maior número é o atual
  turma_id bigint REFERENCES turma, ciclo int CHECK (ciclo > 0),
  livro_id bigint NOT NULL REFERENCES livro,
  professor_id bigint NOT NULL REFERENCES colaborador, -- titular; no ciclo atual, o de hoje
  esquema_id bigint, -- versão da avaliação que vale para a turma; vazio se o livro não tinha
  inicio date NOT NULL, fim date CHECK (fim >= inicio),
  PRIMARY KEY (turma_id, ciclo),
  FOREIGN KEY (esquema_id, livro_id) REFERENCES esquema_avaliacao (id, livro_id)
);
CREATE INDEX turma_ciclo_livro_ix ON turma_ciclo (livro_id);
CREATE INDEX turma_ciclo_professor_ix ON turma_ciclo (professor_id);

CREATE TABLE vinculo ( -- uma passagem do aluno pela turma
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turma_id bigint NOT NULL, aluno_id bigint NOT NULL REFERENCES aluno, idioma_id bigint NOT NULL,
  inicio date NOT NULL, fim date CHECK (fim >= inicio),
  saida text CHECK (saida IN ('TRANSFERENCIA','INTERRUPCAO','RETIRADA','ENCERRAMENTO','REPROVACAO')),
  versao int NOT NULL DEFAULT 0,
  CHECK ((fim IS NULL) = (saida IS NULL)),
  FOREIGN KEY (turma_id, idioma_id) REFERENCES turma (id, idioma_id)
);
-- Uma turma por idioma de cada vez.
CREATE UNIQUE INDEX vinculo_ativo_uk ON vinculo (aluno_id, idioma_id) WHERE fim IS NULL;
CREATE INDEX vinculo_turma_ix ON vinculo (turma_id);
CREATE INDEX vinculo_aluno_ix ON vinculo (aluno_id);

CREATE TABLE vinculo_ciclo ( -- os livros da turma que o aluno fez nessa passagem
  vinculo_id bigint REFERENCES vinculo, ciclo int CHECK (ciclo > 0),
  desde int NOT NULL CHECK (desde > 0), -- primeira prova obrigatória; as anteriores são opcionais
  PRIMARY KEY (vinculo_id, ciclo)
);

CREATE TABLE substituicao (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turma_id bigint NOT NULL REFERENCES turma,
  substituto_id bigint NOT NULL REFERENCES colaborador,
  titular_id bigint NOT NULL REFERENCES colaborador, -- quem era o titular quando foi marcada
  inicio date NOT NULL, fim date NOT NULL,
  motivo text NOT NULL CHECK (motivo <> ''), por text NOT NULL,
  CHECK (fim >= inicio), CHECK (substituto_id <> titular_id),
  -- Um substituto por vez em cada turma.
  EXCLUDE USING gist (int8range(turma_id, turma_id, '[]') WITH &&, daterange(inicio, fim, '[]') WITH &&)
);
CREATE INDEX substituicao_substituto_ix ON substituicao (substituto_id);
