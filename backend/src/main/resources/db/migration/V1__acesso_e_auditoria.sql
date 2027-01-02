-- Base do sistema: pessoas da equipe, acesso, sessões e auditoria.
-- Os demais módulos entram em migrations próprias, depois da validação das telas pela escola.

CREATE TABLE configuracao (            -- parâmetros que a escola altera sem mexer no código
  chave text PRIMARY KEY, valor jsonb NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE colaborador (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(20) NOT NULL UNIQUE,
  tipo text NOT NULL CHECK (tipo IN ('PROFESSOR','FUNCIONARIO','PAINEL')), -- PAINEL: a TV da recepção
  nome text NOT NULL CHECK (nome <> ''), email text NOT NULL DEFAULT '',
  cpf text NOT NULL DEFAULT '' CHECK (cpf ~ '^([0-9]{11})?$'),
  nascimento date, telefone text NOT NULL DEFAULT '',
  endereco jsonb NOT NULL DEFAULT '{}',
  admissao date, desligamento date,
  cargo text NOT NULL DEFAULT '', setor text NOT NULL DEFAULT '', formacao text NOT NULL DEFAULT '',
  idiomas text[] NOT NULL DEFAULT '{}', disponibilidade jsonb NOT NULL DEFAULT '[]', -- só de professor
  ativo boolean NOT NULL DEFAULT true,
  versao integer NOT NULL DEFAULT 0,
  CHECK (desligamento >= admissao),
  CHECK (tipo = 'PAINEL' OR admissao IS NOT NULL)
);
-- Quem é da direção e também dá aula tem os dois cadastros; dentro do mesmo tipo, não se repete.
CREATE UNIQUE INDEX colaborador_cpf_uk ON colaborador (tipo, cpf) WHERE cpf <> '';

CREATE TABLE ausencia (                -- do professor
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  colaborador_id bigint NOT NULL REFERENCES colaborador,
  tipo text NOT NULL CHECK (tipo IN ('FALTA','ATRASO','FERIAS','AFASTAMENTO')),
  inicio date NOT NULL, fim date NOT NULL CHECK (fim >= inicio),
  minutos int CHECK (minutos BETWEEN 1 AND 600),
  motivo text NOT NULL DEFAULT '', justificada boolean NOT NULL,
  CHECK ((tipo = 'ATRASO') = (minutos IS NOT NULL))
);
CREATE INDEX ausencia_ix ON ausencia (colaborador_id, inicio);

CREATE TABLE perfil (
  cargo text PRIMARY KEY CHECK (cargo IN ('DIRECAO','ADMINISTRADOR','COORDENACAO','COORDENACAO_PROFESSOR','SECRETARIA','PROFESSOR','PAINEL')),
  alcance text NOT NULL CHECK (alcance IN ('TODOS','PROPRIAS_TURMAS')),
  permissoes text[] NOT NULL,          -- o catálogo fica no código; direção e administrador têm todas e não se editam
  versao integer NOT NULL DEFAULT 0,
  CHECK (cargo NOT IN ('DIRECAO','ADMINISTRADOR') OR alcance = 'TODOS')
);
INSERT INTO perfil (cargo, alcance, permissoes) VALUES
  ('DIRECAO', 'TODOS', '{}'),
  ('ADMINISTRADOR', 'TODOS', '{}'),
  ('PAINEL', 'TODOS', '{}'),
  ('COORDENACAO', 'TODOS', '{solicitacoes:ver,alunos:ver,anotacoes:ver,anotacoes:escrever,professores:ver,ausencias:registrar,turmas:ver,meta:editar,horarios:ver,frequencia:ver,reposicoes:marcar,chamada:aprovar,avaliacoes:ver,notas:lancar,boletim:observar,notas:reabrir,fechamento:revisar,planejamento:ver,planejamento:comentar,materiais:ver,materiais:editar,calendario:ver,calendario:editar,comunicados:ver,champions:ver,champions:lancar,thematic:ver,thematic:marcar,clube:ver,clube:marcar,tv:ver,mural:ver,gerador:ver,gerador:editar,relatorios:ver}'),
  ('COORDENACAO_PROFESSOR', 'TODOS', '{solicitacoes:ver,alunos:ver,anotacoes:ver,anotacoes:escrever,professores:ver,ausencias:registrar,turmas:ver,meta:editar,horarios:ver,frequencia:ver,chamada:registrar,faltas:justificar,reposicoes:marcar,chamada:aprovar,avaliacoes:ver,notas:lancar,boletim:observar,notas:reabrir,fechamento:revisar,planejamento:ver,planejamento:editar,planejamento:comentar,materiais:ver,materiais:editar,calendario:ver,calendario:editar,comunicados:ver,champions:ver,champions:lancar,thematic:ver,thematic:marcar,clube:ver,clube:marcar,tv:ver,mural:ver,gerador:ver,gerador:editar,relatorios:ver}'),
  ('SECRETARIA', 'TODOS', '{solicitacoes:ver,alunos:ver,alunos:editar,anotacoes:ver,matriculas:ver,matriculas:editar,professores:ver,professores:editar,ausencias:registrar,funcionarios:ver,funcionarios:editar,turmas:ver,turmas:editar,horarios:ver,frequencia:ver,faltas:justificar,reposicoes:marcar,avaliacoes:ver,materiais:ver,materiais:editar,materiais:pdf,calendario:ver,calendario:editar,comunicados:ver,comunicados:editar,champions:ver,champions:lancar,champions:editar,thematic:ver,thematic:marcar,clube:ver,clube:marcar,tv:ver,tv:editar,mural:ver,documentos:ver,gerador:ver,gerador:editar,relatorios:ver}'),
  ('PROFESSOR', 'PROPRIAS_TURMAS', '{solicitacoes:ver,alunos:ver,anotacoes:ver,anotacoes:escrever,turmas:ver,meta:editar,horarios:ver,frequencia:ver,chamada:registrar,faltas:justificar,reposicoes:marcar,avaliacoes:ver,notas:lancar,boletim:observar,planejamento:ver,planejamento:editar,materiais:ver,calendario:ver,comunicados:ver,champions:ver,champions:lancar,thematic:ver,thematic:marcar,clube:ver,clube:marcar,tv:ver,mural:ver,gerador:ver,gerador:editar}');

CREATE TABLE usuario (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  colaborador_id bigint NOT NULL UNIQUE REFERENCES colaborador,
  cargo text NOT NULL REFERENCES perfil,
  email text CHECK (email = lower(email) AND email LIKE '%@%'),
  usuario text CHECK (usuario ~ '^[a-z0-9][a-z0-9._-]{3,29}$'), -- sem @: nunca se confunde com e-mail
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
  CHECK (NOT dois_fatores OR totp_segredo IS NOT NULL),
  CHECK (email IS NOT NULL OR usuario IS NOT NULL),
  CHECK (cargo <> 'PAINEL' OR email IS NULL)
);
CREATE UNIQUE INDEX usuario_email_uk ON usuario (email);
CREATE UNIQUE INDEX usuario_usuario_uk ON usuario (usuario);

CREATE TABLE movimento (               -- linha do tempo que aparece nas fichas
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ficha text NOT NULL CHECK (ficha IN ('USUARIO','EQUIPE','ALUNO','TURMA')), ficha_id bigint NOT NULL,
  tipo text NOT NULL, dados jsonb NOT NULL DEFAULT '{}',
  por text NOT NULL, em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX movimento_ix ON movimento (ficha, ficha_id, id);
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
