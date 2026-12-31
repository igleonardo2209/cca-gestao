-- Cópias de segurança e pedidos de restauração. As cópias ficam em uma pasta, não aqui.

CREATE TABLE backup (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo text NOT NULL CHECK (tipo IN ('DIARIO','SEMANAL','MANUAL')),
  inicio timestamptz NOT NULL, fim timestamptz NOT NULL,
  situacao text NOT NULL CHECK (situacao IN ('CONCLUIDO','FALHOU')),
  nome text UNIQUE, hash text, -- do arquivo na pasta de cópias; só existe depois de conferido
  tamanho_banco bigint NOT NULL, tamanho_arquivos bigint NOT NULL,
  ausentes int NOT NULL, -- anexos ou fotos que o sistema usa e não estavam no disco
  testado_em timestamptz, -- última restauração de ensaio que deu certo
  apagado_em timestamptz, -- venceu e saiu da pasta
  CHECK (fim >= inicio),
  CHECK (situacao = 'FALHOU' OR (nome IS NOT NULL AND hash IS NOT NULL))
);

CREATE TABLE restauracao (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  backup_id bigint NOT NULL REFERENCES backup,
  motivo text NOT NULL CHECK (motivo <> ''),
  situacao text NOT NULL CHECK (situacao IN ('SOLICITADA','CANCELADA')),
  em timestamptz NOT NULL DEFAULT now(), por text NOT NULL
);
CREATE UNIQUE INDEX restauracao_aberta_uk ON restauracao (situacao) WHERE situacao = 'SOLICITADA';
