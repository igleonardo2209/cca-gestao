-- Falhas do sistema, para o administrador. Sem dado pessoal: a mensagem do erro nunca é guardada.

CREATE TABLE falha_do_sistema (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chave text NOT NULL UNIQUE, -- junta as repetidas
  causa text NOT NULL CHECK (causa IN
    ('TELA', 'VERSAO_ANTIGA', 'SERVIDOR', 'BANCO', 'DISCO', 'ANTIVIRUS', 'BACKUP', 'SOBRECARGA')),
  onde text NOT NULL,
  detalhe text NOT NULL CHECK (length(detalhe) <= 4000),
  pedido text,
  vezes int NOT NULL CHECK (vezes > 0),
  primeira timestamptz NOT NULL,
  ultima timestamptz NOT NULL,
  -- Alguém está cuidando dela.
  andamento_em timestamptz,
  andamento_por bigint REFERENCES usuario,
  -- Se acontecer depois disto, volta a ficar aberta.
  resolvida_em timestamptz,
  resolvida_por bigint REFERENCES usuario,
  nota text CHECK (length(nota) <= 500),
  CHECK ((resolvida_em IS NULL) = (resolvida_por IS NULL)),
  CHECK ((resolvida_em IS NULL) = (nota IS NULL)),
  CHECK ((andamento_em IS NULL) = (andamento_por IS NULL))
);

-- Uma linha por solução. Fica mesmo que a falha volte ou saia da lista: é a conta por mês.
CREATE TABLE falha_resolucao (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX falha_resolucao_em_ix ON falha_resolucao (em);
