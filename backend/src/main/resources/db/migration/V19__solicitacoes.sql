-- Solicitações entre a equipe: vão para um setor, e qualquer pessoa dele atende.

CREATE TABLE solicitacao (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo text NOT NULL CHECK (tipo IN ('PROVA', 'PAGINAS', 'MATERIAL', 'OUTRO')),
  setor text NOT NULL CHECK (setor IN ('SECRETARIA', 'COORDENACAO', 'DIRECAO')),
  livro_id bigint REFERENCES livro,
  prova text, -- as unidades dela, como "1-2"
  paginas text NOT NULL CHECK (length(paginas) <= 200),
  copias int CHECK (copias BETWEEN 1 AND 500),
  turma_id bigint REFERENCES turma,
  assunto text NOT NULL CHECK (length(assunto) <= 120),
  detalhe text NOT NULL CHECK (length(detalhe) <= 1000),
  prazo date,
  urgente boolean NOT NULL,
  situacao text NOT NULL
    CHECK (situacao IN ('ABERTA', 'ANDAMENTO', 'CONCLUIDA', 'RECUSADA', 'CANCELADA')),
  -- quem pediu viu o resultado
  finalizada boolean NOT NULL DEFAULT false CHECK (NOT finalizada OR situacao IN ('CONCLUIDA', 'RECUSADA')),
  autor_id bigint NOT NULL REFERENCES colaborador,
  por text NOT NULL,
  em timestamptz NOT NULL,
  versao int NOT NULL DEFAULT 0,
  CHECK ((tipo IN ('PROVA', 'PAGINAS')) = (livro_id IS NOT NULL)),
  CHECK ((livro_id IS NULL) = (copias IS NULL)),
  CHECK ((tipo = 'PROVA') = (prova IS NOT NULL)),
  CHECK ((tipo = 'PAGINAS') = (paginas <> '')),
  CHECK ((livro_id IS NULL) = (assunto <> ''))
);
CREATE INDEX solicitacao_autor_ix ON solicitacao (autor_id);
CREATE INDEX solicitacao_setor_ix ON solicitacao (setor);

CREATE TABLE passo_solicitacao ( -- do pedido ao fim, com as mensagens
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  solicitacao_id bigint NOT NULL REFERENCES solicitacao,
  em timestamptz NOT NULL,
  por text NOT NULL,
  acao text NOT NULL CHECK (acao IN
    ('ABERTA', 'ANDAMENTO', 'CONCLUIDA', 'RECUSADA', 'CANCELADA', 'FINALIZADA', 'MENSAGEM')),
  texto text NOT NULL CHECK (length(texto) <= 1000),
  CHECK (acao NOT IN ('RECUSADA', 'MENSAGEM') OR texto <> '')
);
CREATE INDEX passo_solicitacao_ix ON passo_solicitacao (solicitacao_id);
