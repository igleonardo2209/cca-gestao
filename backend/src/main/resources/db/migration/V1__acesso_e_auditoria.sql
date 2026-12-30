-- Base do sistema: pessoas da equipe, acesso, sessões e auditoria.
-- Os demais módulos entram em migrations próprias, depois da validação das telas pela escola.

CREATE TABLE configuracao (            -- parâmetros que a escola altera sem mexer no código
  chave text PRIMARY KEY, valor jsonb NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE colaborador (             -- o cadastro completo vem com o módulo da equipe
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(20) NOT NULL UNIQUE,
  tipo text NOT NULL CHECK (tipo IN ('PROFESSOR','FUNCIONARIO')),
  nome text NOT NULL, email text NOT NULL DEFAULT '', cargo text NOT NULL DEFAULT '',
  ativo boolean NOT NULL DEFAULT true,
  versao integer NOT NULL DEFAULT 0
);

CREATE TABLE perfil (
  cargo text PRIMARY KEY CHECK (cargo IN ('DIRECAO','COORDENACAO','SECRETARIA','PROFESSOR')),
  alcance text NOT NULL CHECK (alcance IN ('TODOS','PROPRIAS_TURMAS')),
  permissoes text[] NOT NULL,          -- o catálogo fica no código; a direção tem todas e não se edita
  versao integer NOT NULL DEFAULT 0,
  CHECK (cargo <> 'DIRECAO' OR alcance = 'TODOS')
);
INSERT INTO perfil (cargo, alcance, permissoes) VALUES
  ('DIRECAO', 'TODOS', '{}'),
  ('COORDENACAO', 'TODOS', '{alunos:ver,ausencias:registrar,avaliacoes:ver,boletim:observar,calendario:editar,calendario:ver,chamada:aprovar,comunicados:ver,fechamento:revisar,frequencia:ver,horarios:ver,materiais:editar,materiais:ver,meta:editar,mural:ver,notas:lancar,notas:reabrir,planejamento:comentar,planejamento:ver,professores:ver,relatorios:ver,turmas:ver}'),
  ('SECRETARIA', 'TODOS', '{alunos:editar,alunos:ver,ausencias:registrar,avaliacoes:ver,calendario:editar,calendario:ver,comunicados:editar,comunicados:ver,documentos:ver,faltas:justificar,frequencia:ver,funcionarios:editar,funcionarios:ver,horarios:ver,materiais:editar,materiais:ver,mural:ver,professores:editar,professores:ver,relatorios:ver,turmas:editar,turmas:ver}'),
  ('PROFESSOR', 'PROPRIAS_TURMAS', '{alunos:ver,avaliacoes:ver,boletim:observar,calendario:ver,chamada:registrar,comunicados:ver,faltas:justificar,frequencia:ver,horarios:ver,materiais:ver,meta:editar,mural:ver,notas:lancar,planejamento:editar,planejamento:ver,turmas:ver}');

CREATE TABLE usuario (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  colaborador_id bigint NOT NULL UNIQUE REFERENCES colaborador,
  cargo text NOT NULL REFERENCES perfil,
  email text NOT NULL CHECK (email = lower(email)),
  senha_hash text NOT NULL,
  senha_desde timestamptz NOT NULL,
  provisoria boolean NOT NULL DEFAULT true,
  tentativas smallint NOT NULL DEFAULT 0, bloqueado boolean NOT NULL DEFAULT false,
  totp_segredo bytea,                  -- cifrado pela aplicação
  dois_fatores boolean NOT NULL DEFAULT false,
  totp_ultimo bigint NOT NULL DEFAULT 0, -- o mesmo código não vale duas vezes
  ativo boolean NOT NULL DEFAULT true, ultimo_acesso timestamptz,
  preferencias jsonb NOT NULL DEFAULT '{}',
  versao integer NOT NULL DEFAULT 0,
  CHECK (NOT dois_fatores OR totp_segredo IS NOT NULL)
);
CREATE UNIQUE INDEX usuario_email_uk ON usuario (email);

CREATE TABLE usuario_movimento (       -- histórico que aparece na ficha do acesso
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint NOT NULL REFERENCES usuario,
  tipo text NOT NULL, dados jsonb NOT NULL DEFAULT '{}',
  por text NOT NULL, em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX usuario_movimento_ix ON usuario_movimento (usuario_id, id);
CREATE TABLE senha_historico (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint NOT NULL REFERENCES usuario,
  senha_hash text NOT NULL, em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX senha_historico_ix ON senha_historico (usuario_id, id DESC);
CREATE TABLE codigo_reserva (          -- uso único, se a pessoa ficar sem o celular
  usuario_id bigint NOT NULL REFERENCES usuario, codigo_hash text NOT NULL,
  PRIMARY KEY (usuario_id, codigo_hash)
);
CREATE TABLE sessao (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  token_hash text NOT NULL UNIQUE,     -- o valor do cookie nunca é guardado
  usuario_id bigint NOT NULL REFERENCES usuario,
  pendente boolean NOT NULL DEFAULT false, -- senha certa, falta o código da segunda etapa
  aparelho text NOT NULL, ip inet,
  inicio timestamptz NOT NULL DEFAULT now(), ultimo_uso timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessao_usuario_ix ON sessao (usuario_id);

CREATE TABLE acesso_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint REFERENCES usuario, evento text NOT NULL,
  aparelho text NOT NULL, ip inet, em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX acesso_log_ip_ix ON acesso_log (ip, em DESC);
CREATE INDEX acesso_log_usuario_ix ON acesso_log (usuario_id, em DESC);

CREATE TABLE alerta_seguranca (        -- atividade suspeita, avisada ao responsável técnico
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo text NOT NULL, usuario_id bigint REFERENCES usuario, aparelho text,
  em timestamptz NOT NULL DEFAULT now(),
  tratado_por bigint REFERENCES usuario, tratado_em timestamptz, conclusao text,
  CHECK ((tratado_em IS NULL) = (conclusao IS NULL))
);
-- O mesmo problema, ainda sem tratamento, não vira outro alerta.
CREATE UNIQUE INDEX alerta_aberto_uk ON alerta_seguranca (tipo, coalesce(usuario_id, 0), coalesce(aparelho, ''))
  WHERE tratado_em IS NULL;

CREATE TABLE auditoria (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint REFERENCES usuario, -- vazio: comando feito direto no servidor
  cargo text, em timestamptz NOT NULL DEFAULT now(),
  acao text NOT NULL CHECK (acao IN ('CRIOU','ALTEROU','EXCLUIU','CONSULTOU','EXPORTOU')),
  modulo text NOT NULL, registro_tipo text NOT NULL, registro_id text NOT NULL,
  pessoa_tipo text, pessoa_id bigint,  -- o nome é buscado na leitura e some com a anonimização
  texto text NOT NULL DEFAULT '', rota text,
  campos jsonb NOT NULL DEFAULT '[]',  -- já mascarados
  aparelho text NOT NULL, ip inet, correlacao text
);
CREATE INDEX auditoria_registro_ix ON auditoria (registro_tipo, registro_id, id DESC);
CREATE INDEX auditoria_usuario_ix ON auditoria (usuario_id, em DESC);

CREATE FUNCTION bloquear_mudanca() RETURNS trigger LANGUAGE plpgsql AS
$$ BEGIN RAISE EXCEPTION 'registro imutável'; END $$;
CREATE TRIGGER auditoria_imutavel BEFORE UPDATE OR DELETE OR TRUNCATE ON auditoria
  FOR EACH STATEMENT EXECUTE FUNCTION bloquear_mudanca();
CREATE TRIGGER acesso_log_imutavel BEFORE UPDATE OR TRUNCATE ON acesso_log
  FOR EACH STATEMENT EXECUTE FUNCTION bloquear_mudanca();
CREATE TRIGGER senha_historico_imutavel BEFORE UPDATE OR TRUNCATE ON senha_historico
  FOR EACH STATEMENT EXECUTE FUNCTION bloquear_mudanca();
