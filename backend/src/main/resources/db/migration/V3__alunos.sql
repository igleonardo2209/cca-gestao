-- Alunos, responsáveis, idiomas de cada aluno e anotações da equipe.

CREATE SEQUENCE aluno_codigo_seq;

CREATE TABLE aluno (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo text NOT NULL UNIQUE, -- CCA0001; passa a 5 dígitos depois de CCA9999
  nome text NOT NULL CHECK (nome <> ''),
  nome_busca text NOT NULL, -- sem acento e em minúsculas, para achar cadastro repetido
  nascimento date,
  cpf text NOT NULL DEFAULT '' CHECK (cpf ~ '^([0-9]{11})?$'),
  genero text NOT NULL DEFAULT '' CHECK (genero IN ('','F','M','O')),
  telefone text NOT NULL DEFAULT '', email text NOT NULL DEFAULT '',
  endereco jsonb NOT NULL,
  entrada date NOT NULL,
  observacao text NOT NULL DEFAULT '', -- administrativa: professor não vê
  situacao text NOT NULL CHECK (situacao IN ('ATIVO','INATIVO','DESISTENTE')),
  exige_nivelamento boolean NOT NULL, -- voltou depois de parar
  anonimizado boolean NOT NULL DEFAULT false, -- dados pessoais apagados a pedido; não tem volta
  versao int NOT NULL DEFAULT 0,
  CHECK (anonimizado OR nascimento IS NOT NULL)
);
CREATE UNIQUE INDEX aluno_cpf_uk ON aluno (cpf) WHERE cpf <> '';
CREATE INDEX aluno_nome_ix ON aluno (nome_busca, nascimento);

CREATE TABLE responsavel (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome text NOT NULL CHECK (nome <> ''), telefone text NOT NULL, email text NOT NULL,
  endereco jsonb NOT NULL,
  anonimizado boolean NOT NULL DEFAULT false,
  versao int NOT NULL DEFAULT 0
);

CREATE TABLE aluno_responsavel (
  aluno_id bigint REFERENCES aluno, ordem int,
  responsavel_id bigint NOT NULL REFERENCES responsavel,
  parentesco text NOT NULL
    CHECK (parentesco IN ('MAE','PAI','AVO','TIO','IRMAO','CONJUGE','TUTOR','OUTRO')),
  principal boolean NOT NULL, recebe_comunicados boolean NOT NULL,
  PRIMARY KEY (aluno_id, ordem),
  UNIQUE (aluno_id, responsavel_id) DEFERRABLE INITIALLY DEFERRED,
  EXCLUDE USING btree (aluno_id WITH =) WHERE (principal) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX aluno_responsavel_ix ON aluno_responsavel (responsavel_id);

CREATE TABLE percurso ( -- o aluno em um idioma; cada idioma anda por conta própria
  aluno_id bigint REFERENCES aluno, ordem int,
  idioma_id bigint NOT NULL REFERENCES idioma, livro_id bigint NOT NULL,
  situacao text NOT NULL CHECK (situacao IN ('EM_CURSO','INTERROMPIDO','CONCLUIDO')),
  PRIMARY KEY (aluno_id, ordem),
  UNIQUE (aluno_id, idioma_id) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (livro_id, idioma_id) REFERENCES livro (id, idioma_id)
);
CREATE INDEX percurso_livro_ix ON percurso (livro_id);

CREATE TABLE nivelamento (
  aluno_id bigint REFERENCES aluno, ordem int,
  idioma_id bigint NOT NULL REFERENCES idioma,
  data date NOT NULL, nivel text NOT NULL, resultado text NOT NULL,
  aplicado_por text NOT NULL, observacao text NOT NULL,
  PRIMARY KEY (aluno_id, ordem)
);

CREATE TABLE anotacao ( -- interna da equipe; não vai para boletim nem documento
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  aluno_id bigint NOT NULL REFERENCES aluno,
  autor_id bigint NOT NULL REFERENCES colaborador,
  texto text NOT NULL CHECK (length(texto) BETWEEN 1 AND 1000),
  em timestamptz NOT NULL, editada_em timestamptz
);
CREATE INDEX anotacao_ix ON anotacao (aluno_id, em DESC);
