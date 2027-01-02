-- Eventos da escola e planejamento das aulas.

CREATE TABLE evento ( -- início e fim do ano letivo vêm do cadastro de anos
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo text NOT NULL CHECK (tipo IN ('FERIADO','RECESSO','THEMATIC','COMEMORACAO','REUNIAO_PAIS',
    'REUNIAO_PEDAGOGICA','PRAZO','OUTRO')),
  titulo text NOT NULL CHECK (titulo <> ''), descricao text NOT NULL,
  inicio date NOT NULL, fim date NOT NULL CHECK (fim >= inicio),
  hora_inicio text NOT NULL, hora_fim text NOT NULL, -- vazias no evento de dia inteiro
  geral boolean NOT NULL, -- falso: só das turmas em evento_turma
  por text NOT NULL, em timestamptz NOT NULL,
  excluido_por text, excluido_em timestamptz, -- sai das telas e fica no banco
  versao int NOT NULL DEFAULT 0,
  CHECK ((hora_inicio = '') = (hora_fim = '')),
  CHECK (hora_inicio = '' OR tipo NOT IN ('FERIADO','RECESSO')),
  CHECK ((excluido_por IS NULL) = (excluido_em IS NULL))
);
CREATE INDEX evento_periodo_ix ON evento (inicio, fim) WHERE excluido_em IS NULL;

CREATE TABLE evento_turma (
  evento_id bigint REFERENCES evento, turma_id bigint REFERENCES turma,
  PRIMARY KEY (evento_id, turma_id)
);

CREATE TABLE plano (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turma_id bigint NOT NULL REFERENCES turma, data date NOT NULL,
  conteudo text NOT NULL CHECK (conteudo <> ''), objetivos text NOT NULL,
  atividades text NOT NULL, material text NOT NULL,
  situacao text NOT NULL CHECK (situacao IN ('REGISTRADO','AJUSTE_SOLICITADO','AJUSTADO')),
  por text NOT NULL, em timestamptz NOT NULL,
  versao int NOT NULL DEFAULT 0,
  UNIQUE (turma_id, data)
);

CREATE TABLE plano_comentario (
  plano_id bigint REFERENCES plano, ordem int,
  texto text NOT NULL CHECK (texto <> ''), pede_ajuste boolean NOT NULL,
  por text NOT NULL, em timestamptz NOT NULL,
  PRIMARY KEY (plano_id, ordem)
);

CREATE TABLE plano_edicao ( -- o que estava escrito antes em cada campo que mudou
  plano_id bigint REFERENCES plano, ordem int,
  por text NOT NULL, em timestamptz NOT NULL, antes jsonb NOT NULL,
  PRIMARY KEY (plano_id, ordem)
);
