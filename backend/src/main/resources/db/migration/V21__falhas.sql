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
  -- Se acontecer depois disto, volta a ficar aberta.
  resolvida_em timestamptz,
  resolvida_por bigint REFERENCES usuario,
  nota text CHECK (length(nota) <= 500),
  CHECK ((resolvida_em IS NULL) = (resolvida_por IS NULL)),
  CHECK ((resolvida_em IS NULL) = (nota IS NULL))
);
