-- CCA Gestão: modelo inicial do banco (Fase 1). PostgreSQL 16+.
-- É a PROPOSTA de modelo. Na Fase 6 vira migrations Flyway (V1__, V2__ ...) por módulo.
-- Convenções: id bigint identity; datas de negócio em date; instantes em timestamptz;
-- textos de situação com CHECK; nada de exclusão física em dado acadêmico.

CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE TYPE timerange AS RANGE (subtype = time);

-- ───────────── Instituição e configuração ─────────────
CREATE TABLE unidade (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome text NOT NULL UNIQUE,
  ativa boolean NOT NULL DEFAULT true
);
CREATE TABLE instituicao (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  cnpj varchar(14) CHECK (cnpj ~ '^[0-9A-Z]{12}[0-9]{2}$'), razao_social text, nome_fantasia text NOT NULL,
  endereco text, telefone text, email text, responsavel_legal text, cargo_responsavel text,
  logo bytea, logo_tipo text CHECK (logo_tipo IN ('image/png','image/jpeg','image/webp')),
  cabecalho_documentos text, rodape_documentos text, informacoes text,
  opcoes_documentos jsonb NOT NULL DEFAULT '{}'
);
CREATE TABLE configuracao (            -- parâmetros que a escola altera sem mexer no código
  chave text PRIMARY KEY, valor jsonb NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

-- ───────────── Equipe, acesso e segurança ─────────────
CREATE TABLE colaborador (             -- dados comuns de professores e funcionários
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(20) NOT NULL UNIQUE,
  unidade_id bigint NOT NULL REFERENCES unidade,
  nome text NOT NULL, cpf char(11) UNIQUE, data_nascimento date,
  telefone text, email text, endereco jsonb,
  cargo text, setor text,
  data_admissao date NOT NULL, data_desligamento date,
  ativo boolean NOT NULL DEFAULT true,
  CHECK (data_desligamento IS NULL OR data_desligamento >= data_admissao)
);
CREATE TABLE colaborador_historico (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  colaborador_id bigint NOT NULL REFERENCES colaborador,
  campo text NOT NULL, valor_anterior text, valor_novo text,
  em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE perfil (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo text NOT NULL UNIQUE,          -- DIRECAO, COORDENACAO, SECRETARIA, PROFESSOR
  nome text NOT NULL, protegido boolean NOT NULL DEFAULT false,  -- direção: tem tudo e não se edita
  alcance text NOT NULL DEFAULT 'TODOS' CHECK (alcance IN ('TODOS','PROPRIAS_TURMAS'))
);
CREATE TABLE permissao (
  codigo text PRIMARY KEY,              -- ex.: aluno:editar
  modulo text NOT NULL,
  somente_perfis text[]                 -- não delegável fora destes perfis (regras 13 e 21)
);
CREATE TABLE perfil_permissao (
  perfil_id bigint REFERENCES perfil, permissao_codigo text REFERENCES permissao,
  PRIMARY KEY (perfil_id, permissao_codigo)
);
CREATE TABLE usuario (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  colaborador_id bigint NOT NULL UNIQUE REFERENCES colaborador,
  perfil_id bigint NOT NULL REFERENCES perfil,
  email text NOT NULL, senha_hash text NOT NULL,
  senha_alterada_em timestamptz NOT NULL DEFAULT now(),
  trocar_senha boolean NOT NULL DEFAULT true,
  tentativas_falhas smallint NOT NULL DEFAULT 0, bloqueado_em timestamptz,
  totp_segredo_cifrado bytea, totp_ativo boolean NOT NULL DEFAULT false,
  totp_ultimo bigint NOT NULL DEFAULT 0, -- o mesmo código não vale duas vezes
 
  ativo boolean NOT NULL DEFAULT true, ultimo_acesso timestamptz,
  preferencias jsonb NOT NULL DEFAULT '{}'  -- idioma, tema, texto, dashboard, notificações
);
CREATE UNIQUE INDEX usuario_email_uk ON usuario (lower(email));
CREATE TABLE senha_historico (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint NOT NULL REFERENCES usuario,
  senha_hash text NOT NULL, em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE codigo_reserva (          -- uso único, se a pessoa ficar sem o celular
  usuario_id bigint NOT NULL REFERENCES usuario ON DELETE CASCADE,
  codigo_hash text NOT NULL, usado_em timestamptz, PRIMARY KEY (usuario_id, codigo_hash)
);
CREATE TABLE sessao (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  token_hash text NOT NULL UNIQUE,      -- o cookie nunca é guardado
  usuario_id bigint NOT NULL REFERENCES usuario ON DELETE CASCADE,
  aparelho text NOT NULL, ip inet,
  inicio timestamptz NOT NULL DEFAULT now(), ultimo_uso timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE acesso_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint REFERENCES usuario, evento text NOT NULL,
  ip inet, agente text, em timestamptz NOT NULL DEFAULT now()
);
-- Não se altera. Vence por prazo, apagado por rotina com usuário próprio do banco.
CREATE TABLE alerta_seguranca (        -- atividade suspeita, avisada ao responsável técnico
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo text NOT NULL, usuario_id bigint REFERENCES usuario, ip inet,
  detalhe jsonb NOT NULL DEFAULT '{}', -- sem dados pessoais
  em timestamptz NOT NULL DEFAULT now(),
  tratado_por bigint REFERENCES usuario, tratado_em timestamptz, conclusao text
);
CREATE TABLE auditoria (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint REFERENCES usuario, em timestamptz NOT NULL DEFAULT now(),
  acao text NOT NULL, modulo text NOT NULL,
  registro_tipo text NOT NULL, registro_id text NOT NULL,
  antes jsonb, depois jsonb, ip inet, correlacao uuid
);
CREATE INDEX auditoria_registro_ix ON auditoria (registro_tipo, registro_id, em DESC);
CREATE INDEX auditoria_em_ix ON auditoria (em DESC);
CREATE FUNCTION bloquear_mudanca() RETURNS trigger LANGUAGE plpgsql AS
$$ BEGIN RAISE EXCEPTION 'registro de auditoria é imutável'; END $$;
CREATE TRIGGER auditoria_imutavel BEFORE UPDATE OR DELETE OR TRUNCATE ON auditoria
  FOR EACH STATEMENT EXECUTE FUNCTION bloquear_mudanca();
CREATE TRIGGER acesso_log_imutavel BEFORE UPDATE ON acesso_log
  FOR EACH STATEMENT EXECUTE FUNCTION bloquear_mudanca();
CREATE TABLE excecao_autorizada (      -- lotação ou conflito de horário liberado pela direção
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo text NOT NULL CHECK (tipo IN ('CAPACIDADE','HORARIO')),
  justificativa text NOT NULL,
  autorizada_por bigint NOT NULL REFERENCES usuario,
  em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE anexo (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  contexto text NOT NULL CHECK (contexto IN ('COMUNICADO','MATERIAL','EVENTO','AUSENCIA_PROFESSOR')),
  contexto_id bigint NOT NULL, nome_original text NOT NULL,
  chave_objeto text NOT NULL UNIQUE, tipo_mime text NOT NULL,
  tamanho bigint NOT NULL CHECK (tamanho > 0), sha256 char(64) NOT NULL,
  verificacao text NOT NULL DEFAULT 'PENDENTE' CHECK (verificacao IN ('PENDENTE','LIMPO','REJEITADO')),
  enviado_por bigint NOT NULL REFERENCES usuario, em timestamptz NOT NULL DEFAULT now(),
  excluido_em timestamptz
);

-- ───────────── Catálogo acadêmico ─────────────
CREATE TABLE idioma (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome text NOT NULL UNIQUE, ativo boolean NOT NULL DEFAULT true
);
CREATE TABLE nivel (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  idioma_id bigint NOT NULL REFERENCES idioma,
  nome text NOT NULL, ordem int NOT NULL,   -- escala CEFR (QECR): A1 a C2; editável
  ativo boolean NOT NULL DEFAULT true,
  UNIQUE (idioma_id, nome), UNIQUE (id, idioma_id)
);
CREATE TABLE material (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  idioma_id bigint NOT NULL REFERENCES idioma,
  nome text NOT NULL,                   -- coleção: Interchange, Passages...
  UNIQUE (idioma_id, nome), UNIQUE (id, idioma_id)
);
CREATE TABLE livro (                    -- volume de um material; concluir um livro dá certificado
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  material_id bigint NOT NULL, idioma_id bigint NOT NULL,
  nome text NOT NULL, ordem int NOT NULL,
  nivel_id bigint,                      -- vários livros podem estar no mesmo nível CEFR
  proximo_livro_id bigint,              -- sequência da escola, inclusive entre coleções
  publico text NOT NULL DEFAULT 'GERAL' CHECK (publico IN ('GERAL','INFANTIL')),
  editora text, descricao text,
  paginas int CHECK (paginas BETWEEN 1 AND 2000),  -- total, para o andamento das turmas
  disponivel boolean NOT NULL DEFAULT true,
  UNIQUE (idioma_id, nome), UNIQUE (id, idioma_id),
  FOREIGN KEY (material_id, idioma_id) REFERENCES material (id, idioma_id),
  FOREIGN KEY (nivel_id, idioma_id) REFERENCES nivel (id, idioma_id),
  FOREIGN KEY (proximo_livro_id, idioma_id) REFERENCES livro (id, idioma_id),
  CHECK (proximo_livro_id <> id)
);
CREATE TABLE livro_unidade (            -- título opcional de cada unidade, para planejamento
  livro_id bigint REFERENCES livro, numero int CHECK (numero > 0), titulo text NOT NULL,
  PRIMARY KEY (livro_id, numero)
);
CREATE TABLE esquema_avaliacao (       -- forma de avaliação de um livro, com versão
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  livro_id bigint NOT NULL REFERENCES livro, versao int NOT NULL,
  situacao text NOT NULL DEFAULT 'RASCUNHO' CHECK (situacao IN ('RASCUNHO','ATIVO','SUBSTITUIDO')),
  unidades int CHECK (unidades BETWEEN 1 AND 60),
  unidades_por_prova int CHECK (unidades_por_prova BETWEEN 1 AND unidades),
  media_minima numeric(5,2) NOT NULL DEFAULT 60 CHECK (media_minima > 0 AND media_minima <= 100),
  UNIQUE (livro_id, versao), UNIQUE (id, livro_id),
  CHECK (situacao = 'RASCUNHO' OR (unidades IS NOT NULL AND unidades_por_prova IS NOT NULL))
);
CREATE TABLE lacuna (                   -- coluna do boletim: unidades 1-2, 3-4... Cada uma vale 100 pontos
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  esquema_id bigint NOT NULL REFERENCES esquema_avaliacao,
  unidade_inicial int NOT NULL CHECK (unidade_inicial > 0), unidade_final int NOT NULL,
  CHECK (unidade_final >= unidade_inicial), UNIQUE (id, esquema_id),
  EXCLUDE USING gist (esquema_id WITH =, int4range(unidade_inicial, unidade_final, '[]') WITH &&)
);
CREATE UNIQUE INDEX um_esquema_ativo ON esquema_avaliacao (livro_id) WHERE situacao = 'ATIVO';
CREATE TABLE criterio (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  esquema_id bigint NOT NULL REFERENCES esquema_avaliacao,
  nome text NOT NULL, pontos numeric(5,2) NOT NULL CHECK (pontos > 0 AND pontos <= 100),
  minimo numeric(5,2) CHECK (minimo > 0 AND minimo <= pontos),  -- abaixo disto na lacuna: recuperação, mesmo com total >= média
  ordem int NOT NULL,
  UNIQUE (esquema_id, nome), UNIQUE (id, esquema_id)
);
-- Só quando cada prova tem os próprios valores (D50). Sem linhas, valem os do critério em todas as lacunas.
CREATE TABLE criterio_lacuna (
  lacuna_id bigint NOT NULL, criterio_id bigint NOT NULL, esquema_id bigint NOT NULL,
  pontos numeric(5,2) NOT NULL CHECK (pontos > 0 AND pontos <= 100),
  minimo numeric(5,2) CHECK (minimo > 0 AND minimo <= pontos),
  PRIMARY KEY (lacuna_id, criterio_id),
  FOREIGN KEY (lacuna_id, esquema_id) REFERENCES lacuna (id, esquema_id),
  FOREIGN KEY (criterio_id, esquema_id) REFERENCES criterio (id, esquema_id)
);
CREATE FUNCTION exigir_total_100() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE alvo bigint; total numeric;
BEGIN
  IF TG_TABLE_NAME = 'esquema_avaliacao' THEN alvo := NEW.id;
  ELSIF TG_OP = 'DELETE' THEN alvo := OLD.esquema_id;
  ELSE alvo := NEW.esquema_id; END IF;
  IF EXISTS (SELECT 1 FROM esquema_avaliacao WHERE id = alvo AND situacao = 'ATIVO') THEN
    IF EXISTS (SELECT 1 FROM criterio_lacuna WHERE esquema_id = alvo) THEN
      -- A primeira lacuna que não soma 100; todo critério precisa de valor em toda lacuna.
      SELECT coalesce(sum(cl.pontos), 0) INTO total
        FROM lacuna l CROSS JOIN criterio c
        LEFT JOIN criterio_lacuna cl ON cl.lacuna_id = l.id AND cl.criterio_id = c.id
        WHERE l.esquema_id = alvo AND c.esquema_id = alvo
        GROUP BY l.id HAVING coalesce(sum(cl.pontos), 0) <> 100 OR count(cl.pontos) < count(*) LIMIT 1;
      IF FOUND THEN
        RAISE EXCEPTION 'há prova do esquema % que não soma 100 ou está incompleta', alvo
          USING ERRCODE = 'check_violation';
      END IF;
      RETURN NULL;
    END IF;
    SELECT coalesce(sum(pontos), 0) INTO total FROM criterio WHERE esquema_id = alvo;
    IF total <> 100 THEN
      RAISE EXCEPTION 'critérios do esquema % somam %, e precisam somar 100', alvo, total
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER esquema_total_100 AFTER INSERT OR UPDATE ON esquema_avaliacao
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION exigir_total_100();
CREATE CONSTRAINT TRIGGER criterio_lacuna_total_100 AFTER INSERT OR UPDATE OR DELETE ON criterio_lacuna
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION exigir_total_100();
CREATE CONSTRAINT TRIGGER criterio_total_100 AFTER INSERT OR UPDATE OR DELETE ON criterio
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION exigir_total_100();

CREATE TABLE ano_letivo (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ano int NOT NULL UNIQUE, inicio date NOT NULL, fim date NOT NULL,
  situacao text NOT NULL DEFAULT 'PLANEJADO'
    CHECK (situacao IN ('PLANEJADO','ABERTO','EM_REVISAO','ENCERRADO')),
  CHECK (fim > inicio)
);
-- ───────────── Professores ─────────────
CREATE TABLE professor (
  id bigint PRIMARY KEY REFERENCES colaborador, formacao text
);
CREATE TABLE professor_idioma (
  professor_id bigint REFERENCES professor, idioma_id bigint REFERENCES idioma,
  PRIMARY KEY (professor_id, idioma_id)
);
CREATE TABLE disponibilidade (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  professor_id bigint NOT NULL REFERENCES professor,
  dia smallint NOT NULL CHECK (dia BETWEEN 1 AND 6),   -- 1=segunda ... 6=sábado
  inicio time NOT NULL, fim time NOT NULL, CHECK (fim > inicio)
);
CREATE TABLE ausencia_professor (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  professor_id bigint NOT NULL REFERENCES professor,
  tipo text NOT NULL CHECK (tipo IN ('FALTA','ATRASO','FERIAS','AFASTAMENTO')),
  inicio timestamptz NOT NULL, fim timestamptz NOT NULL, motivo text, justificada boolean,
  registrada_por bigint NOT NULL REFERENCES usuario, CHECK (fim > inicio)
);

-- ───────────── Alunos ─────────────
CREATE SEQUENCE aluno_codigo_seq;      -- sequência nunca reutiliza número, mesmo com rollback
CREATE TABLE aluno (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(20) NOT NULL UNIQUE,   -- CCA0001; passa a 5 dígitos após CCA9999
  nome text NOT NULL, nome_busca text NOT NULL, data_nascimento date NOT NULL,
  cpf char(11) UNIQUE, genero text, telefone text, email text, endereco jsonb,
  data_entrada date NOT NULL,
  situacao text NOT NULL DEFAULT 'ATIVO' CHECK (situacao IN ('ATIVO','INATIVO','DESISTENTE')),
  exige_nivelamento boolean NOT NULL DEFAULT false,
  observacao_cadastral text, anonimizado_em timestamptz
);
CREATE FUNCTION aluno_codigo() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE n text;
BEGIN
  IF TG_OP = 'UPDATE' THEN NEW.codigo := OLD.codigo; RETURN NEW; END IF;
  n := nextval('aluno_codigo_seq')::text;
  NEW.codigo := 'CCA' || lpad(n, greatest(4, length(n)), '0');
  RETURN NEW;
END $$;
CREATE TRIGGER aluno_codigo_tg BEFORE INSERT OR UPDATE ON aluno
  FOR EACH ROW EXECUTE FUNCTION aluno_codigo();
CREATE TABLE foto_perfil (             -- já recortada e reduzida; o arquivo original não é guardado
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  aluno_id bigint UNIQUE REFERENCES aluno ON DELETE CASCADE,
  colaborador_id bigint UNIQUE REFERENCES colaborador ON DELETE CASCADE,
  versao integer NOT NULL DEFAULT 1,    -- muda a cada troca
  chave_objeto text NOT NULL UNIQUE,
  tamanho integer NOT NULL CHECK (tamanho BETWEEN 1 AND 300000),
  enviado_por bigint NOT NULL REFERENCES usuario, em timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(aluno_id, colaborador_id) = 1)
);
CREATE INDEX aluno_nome_ix ON aluno (nome_busca text_pattern_ops);
CREATE TABLE responsavel (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome text NOT NULL, telefone text, email text, endereco jsonb
);
CREATE TABLE aluno_responsavel (
  aluno_id bigint REFERENCES aluno, responsavel_id bigint REFERENCES responsavel,
  parentesco text NOT NULL, principal boolean NOT NULL DEFAULT false,
  recebe_comunicados boolean NOT NULL DEFAULT false,
  PRIMARY KEY (aluno_id, responsavel_id)
);
CREATE UNIQUE INDEX um_responsavel_principal ON aluno_responsavel (aluno_id) WHERE principal;
CREATE TABLE percurso (                -- aluno num idioma: a unidade de tudo que é acadêmico
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  aluno_id bigint NOT NULL REFERENCES aluno, idioma_id bigint NOT NULL REFERENCES idioma,
  livro_atual_id bigint,                -- o nível CEFR vem do livro
  situacao text NOT NULL DEFAULT 'EM_CURSO' CHECK (situacao IN ('EM_CURSO','INTERROMPIDO','CONCLUIDO')),
  UNIQUE (aluno_id, idioma_id), UNIQUE (id, idioma_id),
  FOREIGN KEY (livro_atual_id, idioma_id) REFERENCES livro (id, idioma_id)
);
CREATE TABLE movimentacao (            -- linha do tempo da ficha
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  aluno_id bigint NOT NULL REFERENCES aluno, percurso_id bigint REFERENCES percurso,
  tipo text NOT NULL, dados jsonb NOT NULL DEFAULT '{}',
  usuario_id bigint REFERENCES usuario, em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE nivelamento (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  percurso_id bigint NOT NULL, idioma_id bigint NOT NULL, nivel_id bigint NOT NULL,
  data date NOT NULL, resultado text NOT NULL, observacao text,
  aplicado_por bigint NOT NULL REFERENCES colaborador,
  FOREIGN KEY (percurso_id, idioma_id) REFERENCES percurso (id, idioma_id),
  FOREIGN KEY (nivel_id, idioma_id) REFERENCES nivel (id, idioma_id)
);

-- ───────────── Turmas e horários ─────────────
CREATE TABLE turma (                   -- permanente: muda de livro em turma_livro
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  unidade_id bigint NOT NULL REFERENCES unidade,
  codigo varchar(20) NOT NULL UNIQUE, nome text NOT NULL,
  emoji varchar(32),                    -- identifica a turma nas telas
  ano_inicio int NOT NULL,
  idioma_id bigint NOT NULL REFERENCES idioma,
  professor_id bigint NOT NULL REFERENCES professor,
  capacidade int NOT NULL CHECK (capacidade > 0),
  meta_paginas int CHECK (meta_paginas BETWEEN 1 AND 100),  -- por aula; vale também no próximo livro
  situacao text NOT NULL DEFAULT 'ATIVA' CHECK (situacao IN ('ATIVA','ENCERRADA','CANCELADA')),
  UNIQUE (id, idioma_id), UNIQUE (id, professor_id)
);
CREATE UNIQUE INDEX turma_nome_ix ON turma (unidade_id, lower(nome)) WHERE situacao = 'ATIVA';
CREATE TABLE turma_livro (             -- um livro da turma; pode atravessar o ano
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turma_id bigint NOT NULL, idioma_id bigint NOT NULL,
  ordem int NOT NULL CHECK (ordem > 0),
  livro_id bigint NOT NULL,
  esquema_id bigint,                    -- versão congelada; vazio enquanto o livro não tem avaliação
  professor_id bigint NOT NULL REFERENCES professor,  -- titular; fica como estava no fim do livro
  inicio date NOT NULL, fim date CHECK (fim >= inicio),
  UNIQUE (turma_id, ordem), UNIQUE (id, turma_id), UNIQUE (id, esquema_id),
  FOREIGN KEY (turma_id, idioma_id) REFERENCES turma (id, idioma_id),
  FOREIGN KEY (livro_id, idioma_id) REFERENCES livro (id, idioma_id),
  FOREIGN KEY (esquema_id, livro_id) REFERENCES esquema_avaliacao (id, livro_id)
);
CREATE UNIQUE INDEX turma_livro_atual_ix ON turma_livro (turma_id) WHERE fim IS NULL;
CREATE TABLE turma_horario (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turma_id bigint NOT NULL,
  professor_id bigint NOT NULL,         -- acompanha o titular da turma
  dia smallint NOT NULL CHECK (dia BETWEEN 1 AND 6),
  inicio time NOT NULL, fim time NOT NULL,
  vigencia daterange NOT NULL, excecao_id bigint REFERENCES excecao_autorizada,
  CHECK (fim > inicio),
  FOREIGN KEY (turma_id, professor_id) REFERENCES turma (id, professor_id) ON UPDATE CASCADE,
  CONSTRAINT conflito_professor EXCLUDE USING gist
    (professor_id WITH =, dia WITH =, timerange(inicio, fim) WITH &&, vigencia WITH &&)
    WHERE (excecao_id IS NULL),
  CONSTRAINT conflito_turma EXCLUDE USING gist
    (turma_id WITH =, dia WITH =, timerange(inicio, fim) WITH &&, vigencia WITH &&)
);
CREATE TABLE vinculo_turma (           -- aluno na turma; não é um fluxo de matrícula
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  percurso_id bigint NOT NULL, turma_id bigint NOT NULL, idioma_id bigint NOT NULL,
  inicio date NOT NULL, fim date,
  saida text CHECK (saida IN ('TRANSFERENCIA','INTERRUPCAO','RETIRADA','REPROVACAO','ENCERRAMENTO')),
  excecao_id bigint REFERENCES excecao_autorizada,
  FOREIGN KEY (percurso_id, idioma_id) REFERENCES percurso (id, idioma_id),
  FOREIGN KEY (turma_id, idioma_id) REFERENCES turma (id, idioma_id),
  CHECK ((fim IS NULL) = (saida IS NULL)), CHECK (fim IS NULL OR fim >= inicio)
);
CREATE UNIQUE INDEX um_vinculo_ativo_por_idioma ON vinculo_turma (percurso_id) WHERE fim IS NULL;
CREATE INDEX vinculo_turma_ix ON vinculo_turma (turma_id) WHERE fim IS NULL;
CREATE TABLE substituicao (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turma_id bigint NOT NULL REFERENCES turma,
  titular_id bigint NOT NULL REFERENCES professor, substituto_id bigint NOT NULL REFERENCES professor,
  inicio date NOT NULL, fim date NOT NULL, motivo text NOT NULL,
  ausencia_id bigint REFERENCES ausencia_professor,
  registrada_por bigint NOT NULL REFERENCES usuario,
  CHECK (fim >= inicio), CHECK (titular_id <> substituto_id),
  EXCLUDE USING gist (turma_id WITH =, daterange(inicio, fim, '[]') WITH &&)
);

-- ───────────── Frequência ─────────────
CREATE TABLE chamada (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turma_id bigint NOT NULL REFERENCES turma, data date NOT NULL,
  turma_livro_id bigint NOT NULL,       -- livro em que a turma estava: a frequência do boletim é a dele
  registrada_por bigint NOT NULL REFERENCES usuario, em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (turma_id, data),
  FOREIGN KEY (turma_livro_id, turma_id) REFERENCES turma_livro (id, turma_id)
);
CREATE TABLE presenca (
  chamada_id bigint REFERENCES chamada, vinculo_id bigint REFERENCES vinculo_turma,
  situacao text NOT NULL CHECK (situacao IN ('PRESENTE','AUSENTE','JUSTIFICADO')),
  justificativa text, justificada_por bigint REFERENCES usuario,
  PRIMARY KEY (chamada_id, vinculo_id),
  CHECK (situacao <> 'JUSTIFICADO' OR justificativa IS NOT NULL)
);
CREATE INDEX presenca_vinculo_ix ON presenca (vinculo_id);
CREATE TABLE chamada_alteracao (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chamada_id bigint NOT NULL REFERENCES chamada, proposta jsonb NOT NULL, motivo text,
  situacao text NOT NULL DEFAULT 'PENDENTE' CHECK (situacao IN ('PENDENTE','APROVADA','RECUSADA')),
  solicitada_por bigint NOT NULL REFERENCES usuario, em timestamptz NOT NULL DEFAULT now(),
  decidida_por bigint REFERENCES usuario, decidida_em timestamptz,
  CHECK ((situacao = 'PENDENTE') = (decidida_por IS NULL))
);
CREATE UNIQUE INDEX uma_alteracao_pendente ON chamada_alteracao (chamada_id) WHERE situacao = 'PENDENTE';

-- ───────────── Avaliações e notas ─────────────
CREATE TABLE avaliacao (                -- um critério numa lacuna, para a turma
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turma_livro_id bigint NOT NULL, esquema_id bigint NOT NULL,
  lacuna_id bigint NOT NULL, criterio_id bigint NOT NULL,
  nome text NOT NULL, descricao text, data date NOT NULL,
  pontuacao_maxima numeric(6,2) NOT NULL CHECK (pontuacao_maxima > 0),
  peso numeric(6,2) NOT NULL DEFAULT 1 CHECK (peso > 0),  -- entre avaliações do mesmo critério e lacuna
  professor_id bigint NOT NULL REFERENCES professor,
  UNIQUE (id, pontuacao_maxima),
  FOREIGN KEY (turma_livro_id, esquema_id) REFERENCES turma_livro (id, esquema_id),
  FOREIGN KEY (lacuna_id, esquema_id) REFERENCES lacuna (id, esquema_id),
  FOREIGN KEY (criterio_id, esquema_id) REFERENCES criterio (id, esquema_id)
);
CREATE TABLE nota (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  avaliacao_id bigint NOT NULL, percurso_id bigint NOT NULL REFERENCES percurso,
  tentativa int NOT NULL DEFAULT 0 CHECK (tentativa >= 0),  -- 0 = original; 1, 2, 3... = recuperações até passar
  pontuacao_maxima numeric(6,2) NOT NULL,  -- copiada pela FK, para o banco barrar nota acima do máximo
  valor numeric(6,2) NOT NULL, em date NOT NULL DEFAULT current_date,
  UNIQUE (avaliacao_id, percurso_id, tentativa),
  FOREIGN KEY (avaliacao_id, pontuacao_maxima) REFERENCES avaliacao (id, pontuacao_maxima) ON UPDATE CASCADE,
  CHECK (valor BETWEEN 0 AND pontuacao_maxima)
);
CREATE INDEX nota_percurso_ix ON nota (percurso_id);
CREATE VIEW nota_considerada AS         -- vale a maior entre a original e as recuperações
  SELECT avaliacao_id, percurso_id, max(valor) AS valor, max(tentativa) AS recuperacoes
  FROM nota GROUP BY avaliacao_id, percurso_id;
CREATE TABLE boletim_observacao (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  percurso_id bigint NOT NULL REFERENCES percurso, ano_letivo_id bigint NOT NULL REFERENCES ano_letivo,
  texto text NOT NULL, autor_id bigint NOT NULL REFERENCES usuario, em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE fechamento_livro (
  turma_livro_id bigint PRIMARY KEY REFERENCES turma_livro,
  finalizada_por bigint REFERENCES usuario, finalizada_em timestamptz,
  revisada_por bigint REFERENCES usuario, revisada_em timestamptz,
  reaberta_por bigint REFERENCES usuario, reaberta_em timestamptz, motivo_reabertura text
);
CREATE TABLE resultado_livro (         -- fotografia do fim do livro; o ano é o da confirmação
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  percurso_id bigint NOT NULL REFERENCES percurso, ano_letivo_id bigint NOT NULL REFERENCES ano_letivo,
  turma_livro_id bigint NOT NULL REFERENCES turma_livro, nivel_id bigint NOT NULL REFERENCES nivel,
  livro_id bigint NOT NULL REFERENCES livro, professor_id bigint NOT NULL REFERENCES professor,
  media numeric(5,2) NOT NULL CHECK (media BETWEEN 0 AND 100),
  presencas int NOT NULL, faltas int NOT NULL, justificadas int NOT NULL,
  resultado text NOT NULL CHECK (resultado IN ('APROVADO','REPROVADO')),
  proximo_livro_id bigint REFERENCES livro, detalhe jsonb NOT NULL,
  confirmado_por bigint NOT NULL REFERENCES usuario, em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (percurso_id, turma_livro_id)
);

-- ───────────── Planejamento pedagógico ─────────────
CREATE TABLE planejamento (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turma_id bigint NOT NULL REFERENCES turma, data date NOT NULL,
  conteudo text NOT NULL, objetivos text, atividades text, material text,
  situacao text NOT NULL DEFAULT 'REGISTRADO' CHECK (situacao IN ('REGISTRADO','AJUSTE_SOLICITADO','AJUSTADO')),
  autor_id bigint NOT NULL REFERENCES usuario, em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (turma_id, data)
);
CREATE TABLE planejamento_comentario (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  planejamento_id bigint NOT NULL REFERENCES planejamento, texto text NOT NULL,
  pede_ajuste boolean NOT NULL DEFAULT false,
  autor_id bigint NOT NULL REFERENCES usuario, em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE planejamento_edicao (     -- texto anterior dos campos que mudaram
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  planejamento_id bigint NOT NULL REFERENCES planejamento, antes jsonb NOT NULL,
  autor_id bigint NOT NULL REFERENCES usuario, em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE conteudo_ministrado (     -- separado do planejamento, sem comparação automática
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turma_id bigint NOT NULL REFERENCES turma, data date NOT NULL,
  conteudo text NOT NULL, atividades text, observacao_aula text,
  pagina_inicial int CHECK (pagina_inicial > 0), pagina_final int,
  CHECK ((pagina_inicial IS NULL) = (pagina_final IS NULL)), CHECK (pagina_final >= pagina_inicial),
  autor_id bigint NOT NULL REFERENCES usuario, UNIQUE (turma_id, data)
);
ALTER TABLE conteudo_ministrado ADD COLUMN tarefa text CHECK (length(tarefa) <= 500);  -- para a aula seguinte
CREATE TABLE tarefa_entrega (          -- conferida na aula seguinte; sem linha = não conferida
  conteudo_id bigint NOT NULL REFERENCES conteudo_ministrado ON DELETE CASCADE,
  aluno_id bigint NOT NULL REFERENCES aluno,
  situacao text NOT NULL CHECK (situacao IN ('FEZ', 'PARTE', 'NAO_FEZ')),
  PRIMARY KEY (conteudo_id, aluno_id)
);
CREATE TABLE aluno_anotacao (          -- interna; a que sai no boletim é boletim_observacao
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  aluno_id bigint NOT NULL REFERENCES aluno, autor_id bigint NOT NULL REFERENCES usuario,
  texto text NOT NULL CHECK (length(texto) BETWEEN 1 AND 1000),
  em timestamptz NOT NULL DEFAULT now(), editada_em timestamptz
);
CREATE INDEX aluno_anotacao_ix ON aluno_anotacao (aluno_id, em DESC);

-- ───────────── Comunicação, calendário e documentos ─────────────
CREATE TABLE evento (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo text NOT NULL, titulo text NOT NULL, descricao text,
  inicio timestamptz NOT NULL, fim timestamptz NOT NULL, dia_inteiro boolean NOT NULL DEFAULT true,
  geral boolean NOT NULL DEFAULT true,
  criado_por bigint NOT NULL REFERENCES usuario, excluido_em timestamptz, CHECK (fim >= inicio)
);
CREATE TABLE evento_turma (
  evento_id bigint REFERENCES evento, turma_id bigint REFERENCES turma, PRIMARY KEY (evento_id, turma_id)
);
CREATE TABLE comunicado (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  titulo text NOT NULL, conteudo text NOT NULL,
  publicacao date NOT NULL,             -- futura: só quem publica enxerga até o dia
  prioridade text NOT NULL DEFAULT 'NORMAL' CHECK (prioridade IN ('NORMAL','IMPORTANTE','URGENTE')),
  autor_id bigint NOT NULL REFERENCES usuario,
  editado_por bigint REFERENCES usuario, editado_em timestamptz, excluido_em timestamptz
);
CREATE TABLE comunicado_leitura (
  comunicado_id bigint REFERENCES comunicado, usuario_id bigint REFERENCES usuario,
  lido_em timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (comunicado_id, usuario_id)
);
CREATE TABLE notificacao (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint NOT NULL REFERENCES usuario, tipo text NOT NULL,
  texto text NOT NULL,                  -- chave de tradução; a frase sai no idioma da pessoa
  dados jsonb NOT NULL, link text, em timestamptz NOT NULL DEFAULT now(), lida_em timestamptz,
  chaves text[] NOT NULL DEFAULT '{}'   -- origem do aviso: não repete e permite dar baixa
);
CREATE INDEX notificacao_nao_lida_ix ON notificacao (usuario_id, em DESC) WHERE lida_em IS NULL;
CREATE TABLE documento_emitido (       -- guarda o registro da emissão, não o PDF
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero text NOT NULL UNIQUE, tipo text NOT NULL
    CHECK (tipo IN ('MATRICULA','FREQUENCIA','CONCLUSAO','HISTORICO')),
  aluno_id bigint NOT NULL REFERENCES aluno,
  conteudo jsonb NOT NULL,             -- o que o documento dizia no dia, para a segunda via sair igual
  resultado_livro_id bigint REFERENCES resultado_livro ON DELETE SET NULL, -- certificado sem resultado aprovado não vale mais
  emitido_por bigint NOT NULL REFERENCES usuario, em timestamptz NOT NULL DEFAULT now()
);

-- ───────────── LGPD e operação ─────────────
CREATE TABLE lgpd_solicitacao (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo text NOT NULL CHECK (tipo IN ('ACESSO','CORRECAO','EXCLUSAO','EXPORTACAO')),
  titular_tipo text NOT NULL CHECK (titular_tipo IN ('ALUNO','RESPONSAVEL','COLABORADOR')),
  titular_id bigint NOT NULL, solicitante text, detalhe text, prazo date NOT NULL,
  situacao text NOT NULL DEFAULT 'ABERTA' CHECK (situacao IN ('ABERTA','ATENDIDA','NEGADA')),
  resposta text, aberta_em timestamptz NOT NULL DEFAULT now(),
  concluida_por bigint REFERENCES usuario, concluida_em timestamptz
);
CREATE TABLE consentimento (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  aluno_id bigint NOT NULL REFERENCES aluno, responsavel_id bigint REFERENCES responsavel,
  finalidade text NOT NULL, assinado_em date NOT NULL, registrado_por bigint NOT NULL REFERENCES usuario,
  revogado_em timestamptz
);
CREATE UNIQUE INDEX consentimento_vigente_uk ON consentimento (aluno_id, finalidade) WHERE revogado_em IS NULL;
CREATE TABLE backup_execucao (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo text NOT NULL CHECK (tipo IN ('DIARIO','SEMANAL','MANUAL')),
  alvo text NOT NULL CHECK (alvo IN ('BANCO','ARQUIVOS')),
  inicio timestamptz NOT NULL, fim timestamptz, tamanho bigint, sha256 char(64),
  situacao text NOT NULL CHECK (situacao IN ('EXECUTANDO','CONCLUIDO','FALHOU')),
  restauracao_testada_em timestamptz, erro text
);
CREATE TABLE restauracao_pedido (      -- nunca restaura por cima do banco em uso (D14)
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  backup_id bigint NOT NULL REFERENCES backup_execucao, motivo text NOT NULL,
  situacao text NOT NULL DEFAULT 'SOLICITADA' CHECK (situacao IN ('SOLICITADA','CONCLUIDA','CANCELADA')),
  pedido_por bigint NOT NULL REFERENCES usuario, em timestamptz NOT NULL DEFAULT now(), encerrado_em timestamptz
);
CREATE UNIQUE INDEX restauracao_aberta_uk ON restauracao_pedido ((true)) WHERE situacao = 'SOLICITADA';
