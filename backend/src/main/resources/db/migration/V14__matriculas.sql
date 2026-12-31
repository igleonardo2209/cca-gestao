-- Contratos de matrícula e o período de rematrícula. Não há controle de pagamento.

CREATE TABLE periodo_rematricula (
  ano int PRIMARY KEY, inicio date NOT NULL, fim date NOT NULL,
  CHECK (fim >= inicio)
);

-- O que o papel dizia no dia, sem a logo. A aplicação só muda a situação, a assinatura e o motivo:
-- para corrigir, cancela e faz outro.
CREATE TABLE contrato (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ano_emissao int NOT NULL, ordem int NOT NULL CHECK (ordem > 0), -- a numeração recomeça a cada ano
  data date NOT NULL,
  aluno_id bigint NOT NULL REFERENCES aluno,
  responsavel_id bigint REFERENCES responsavel, -- quem assina pelo menor de idade
  tipo text NOT NULL CHECK (tipo IN ('MATRICULA','REMATRICULA')),
  ano int NOT NULL, -- o do curso
  idioma text NOT NULL, livro text NOT NULL, campanha text NOT NULL, modelo text NOT NULL,
  empresa jsonb NOT NULL, pessoa jsonb NOT NULL, condicoes jsonb NOT NULL, -- valores em centavos
  quadro text NOT NULL, texto text NOT NULL,
  situacao text NOT NULL DEFAULT 'EMITIDO' CHECK (situacao IN ('EMITIDO','ASSINADO','CANCELADO')),
  assinado_em date CHECK (assinado_em >= data),
  motivo text NOT NULL DEFAULT '',
  emitido_por bigint NOT NULL REFERENCES usuario, por text NOT NULL,
  em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ano_emissao, ordem),
  CHECK (situacao <> 'ASSINADO' OR assinado_em IS NOT NULL)
);
CREATE UNIQUE INDEX contrato_valido_uk ON contrato (aluno_id, idioma, ano) WHERE situacao <> 'CANCELADO';
CREATE INDEX contrato_aluno_ix ON contrato (aluno_id);
CREATE INDEX contrato_responsavel_ix ON contrato (responsavel_id);
