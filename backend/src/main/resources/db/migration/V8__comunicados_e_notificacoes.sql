-- Mural de comunicados e a central de notificações de cada pessoa.

CREATE TABLE comunicado (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  titulo text NOT NULL CHECK (titulo <> ''), conteudo text NOT NULL CHECK (conteudo <> ''),
  publicacao date NOT NULL, -- no futuro: agendado, só quem publica vê
  prioridade text NOT NULL CHECK (prioridade IN ('NORMAL','IMPORTANTE','URGENTE')),
  autor_id bigint NOT NULL REFERENCES usuario, por text NOT NULL,
  editado_por text, editado_em timestamptz, -- só o que mudou depois de publicado
  excluido_por text, excluido_em timestamptz, -- sai das telas e fica no banco
  versao int NOT NULL DEFAULT 0,
  CHECK ((editado_por IS NULL) = (editado_em IS NULL)),
  CHECK ((excluido_por IS NULL) = (excluido_em IS NULL))
);
CREATE INDEX comunicado_ordem_ix ON comunicado (publicacao DESC, id DESC) WHERE excluido_em IS NULL;

CREATE TABLE comunicado_leitura (
  comunicado_id bigint REFERENCES comunicado, usuario_id bigint REFERENCES usuario,
  em timestamptz NOT NULL,
  PRIMARY KEY (comunicado_id, usuario_id)
);

CREATE TABLE notificacao (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint NOT NULL REFERENCES usuario,
  tipo text NOT NULL CHECK (tipo IN ('COMUNICADO','EVENTO','HORARIO','SUBSTITUICAO','ACADEMICO',
    'PLANEJAMENTO','APROVACAO','REGISTRO','SOLICITACAO')),
  texto text NOT NULL, dados jsonb NOT NULL, -- a frase é montada na tela, no idioma da pessoa
  rota text,
  chaves text[] NOT NULL, -- o que originou o aviso: impede repetir e permite dar baixa
  em timestamptz NOT NULL DEFAULT now(),
  lida boolean NOT NULL DEFAULT false
);
CREATE INDEX notificacao_usuario_ix ON notificacao (usuario_id, id DESC);
CREATE INDEX notificacao_chaves_ix ON notificacao USING gin (chaves);

CREATE TABLE central_avisos ( -- sem linha: nada desligado e nunca conferida
  usuario_id bigint PRIMARY KEY REFERENCES usuario,
  desligados text[] NOT NULL DEFAULT '{}'
    CHECK (NOT desligados && ARRAY['COMUNICADO','SOLICITACAO']),
  conferida_em timestamptz -- a última vez que os avisos do dia foram procurados
);
