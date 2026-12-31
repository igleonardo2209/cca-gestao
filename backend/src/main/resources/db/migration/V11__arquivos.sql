-- O conteúdo fica cifrado em disco, fora do banco; aqui, só de quem é e onde está.
CREATE TABLE arquivo (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chave text NOT NULL UNIQUE,            -- nome sorteado do arquivo em disco
  nome text NOT NULL CHECK (nome <> ''), tamanho int NOT NULL CHECK (tamanho > 0),
  usuario_id bigint NOT NULL REFERENCES usuario, -- quem enviou
  dono_tipo text CHECK (dono_tipo IN ('evento','comunicado','contrato')), dono_id bigint,
  solto_em timestamptz,                  -- desde quando nenhum registro usa; some depois de um dia
  CHECK ((dono_tipo IS NULL) = (dono_id IS NULL)),
  CHECK ((dono_id IS NULL) = (solto_em IS NOT NULL))
);
CREATE INDEX arquivo_dono_ix ON arquivo (dono_tipo, dono_id);
CREATE INDEX arquivo_solto_ix ON arquivo (solto_em) WHERE solto_em IS NOT NULL;

CREATE TABLE foto (
  dono_tipo text NOT NULL CHECK (dono_tipo IN ('ALUNO','EQUIPE')), dono_id bigint NOT NULL,
  versao bigint NOT NULL CHECK (versao > 0), -- muda a cada troca, para ninguém continuar vendo a antiga
  chave text NOT NULL UNIQUE,
  PRIMARY KEY (dono_tipo, dono_id)
);

CREATE TABLE autorizacao_imagem (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  aluno_id bigint NOT NULL REFERENCES aluno,
  responsavel_id bigint REFERENCES responsavel, -- vazio: o próprio aluno, maior de idade
  data date NOT NULL,                    -- a do termo assinado
  registrado_por text NOT NULL, em timestamptz NOT NULL DEFAULT now(),
  revogada_por text, revogada_em timestamptz,
  CHECK ((revogada_por IS NULL) = (revogada_em IS NULL))
);
CREATE UNIQUE INDEX autorizacao_imagem_uk ON autorizacao_imagem (aluno_id) WHERE revogada_em IS NULL;
CREATE INDEX autorizacao_imagem_aluno_ix ON autorizacao_imagem (aluno_id, id);
