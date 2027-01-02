-- PDFs dos livros e das provas, e os pedidos feitos no gerador de documentos.

CREATE TABLE pdf_livro ( -- o conteúdo fica no disco, cifrado
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  livro_id bigint NOT NULL REFERENCES livro,
  prova text CHECK (prova ~ '^[0-9]{1,3}(-[0-9]{1,3})?$'), -- as unidades dela; vazio é o livro
  gabarito boolean NOT NULL DEFAULT false, -- as respostas da prova, e não a prova
  nome text NOT NULL CHECK (length(nome) BETWEEN 1 AND 120),
  tamanho int NOT NULL CHECK (tamanho BETWEEN 1 AND 104857600),
  primeira int NOT NULL DEFAULT 1 CHECK (primeira BETWEEN 1 AND 200), -- folha com a página 1
  chave text NOT NULL UNIQUE,
  CHECK (prova IS NULL OR primeira = 1),
  CHECK (prova IS NOT NULL OR NOT gabarito),
  UNIQUE NULLS NOT DISTINCT (livro_id, prova, gabarito)
);

CREATE TABLE material_pedido (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome text NOT NULL CHECK (length(nome) BETWEEN 1 AND 60),
  quantidade text NOT NULL CHECK (length(quantidade) <= 8),
  professor text NOT NULL CHECK (length(professor) <= 40), -- para quem entregar
  autor_id bigint NOT NULL REFERENCES colaborador,
  por text NOT NULL,
  em timestamptz NOT NULL
);

CREATE TABLE pedido_livro (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  aluno_id bigint NOT NULL REFERENCES aluno,
  livro_id bigint NOT NULL REFERENCES livro,
  chegada date,
  entrega date,
  autor_id bigint NOT NULL REFERENCES colaborador,
  por text NOT NULL,
  em timestamptz NOT NULL,
  versao int NOT NULL DEFAULT 0,
  CHECK (entrega >= chegada)
);
CREATE INDEX pedido_livro_aluno_ix ON pedido_livro (aluno_id);
