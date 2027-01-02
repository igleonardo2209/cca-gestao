-- Documentos emitidos e o histórico das configurações.

CREATE TABLE mudanca_configuracao ( -- o que aparece no fim de cada parte das configurações
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  secao text NOT NULL CHECK (secao IN ('instituicao','documentos','regras','idiomas','seguranca','contrato')),
  mudancas jsonb NOT NULL,
  por text NOT NULL, em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE documento ( -- o que o papel dizia no dia, sem a logo: a segunda via sai igual
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ano int NOT NULL, ordem int NOT NULL CHECK (ordem > 0), -- a numeração recomeça a cada ano
  tipo text NOT NULL CHECK (tipo IN ('MATRICULA','FREQUENCIA','CONCLUSAO','HISTORICO')),
  data date NOT NULL,
  aluno_id bigint NOT NULL REFERENCES aluno,
  turma_id bigint, ciclo int, livro text, -- o resultado que o certificado atesta
  papel jsonb NOT NULL,    -- escola, cidade e assinatura
  aluno jsonb NOT NULL,    -- nome, nascimento e CPF como estavam
  conteudo jsonb NOT NULL,
  emitido_por bigint NOT NULL REFERENCES usuario, por text NOT NULL,
  em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ano, ordem),
  CHECK ((tipo = 'CONCLUSAO') = (turma_id IS NOT NULL AND ciclo IS NOT NULL AND livro IS NOT NULL)),
  FOREIGN KEY (turma_id, ciclo) REFERENCES turma_ciclo
);
CREATE INDEX documento_aluno_ix ON documento (aluno_id);
