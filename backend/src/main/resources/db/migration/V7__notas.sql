-- Notas, boletim e fechamento de cada livro de uma turma.

CREATE TABLE avaliacao_turma ( -- a padrão de cada critério só existe depois da primeira nota
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turma_id bigint NOT NULL, ciclo int NOT NULL,
  prova text NOT NULL, -- unidades cobertas, como '1-2'
  criterio text NOT NULL, nome text NOT NULL CHECK (nome <> ''), descricao text NOT NULL,
  data date,
  maximo numeric(6,2) NOT NULL CHECK (maximo > 0 AND maximo <= 1000),
  peso numeric(5,2) NOT NULL CHECK (peso > 0 AND peso <= 100),
  professor_id bigint NOT NULL REFERENCES colaborador,
  versao int NOT NULL DEFAULT 0,
  FOREIGN KEY (turma_id, ciclo) REFERENCES turma_ciclo
);
CREATE INDEX avaliacao_turma_ix ON avaliacao_turma (turma_id, ciclo);

CREATE TABLE nota (
  avaliacao_id bigint REFERENCES avaliacao_turma, aluno_id bigint REFERENCES aluno,
  tentativa int CHECK (tentativa >= 0), -- 0 é a original; as outras, recuperações
  valor numeric(6,2) NOT NULL CHECK (valor >= 0),
  data date NOT NULL,
  PRIMARY KEY (avaliacao_id, aluno_id, tentativa)
);
CREATE INDEX nota_aluno_ix ON nota (aluno_id);

CREATE TABLE alteracao_nota ( -- nota mudada depois de lançada, e cada recuperação
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  avaliacao_id bigint REFERENCES avaliacao_turma ON DELETE SET NULL,
  aluno_id bigint NOT NULL REFERENCES aluno,
  tentativa int NOT NULL,
  de numeric(6,2), para numeric(6,2), -- vazio: não havia nota, ou foi apagada
  por text NOT NULL, em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX alteracao_nota_ix ON alteracao_nota (aluno_id);

CREATE TABLE divisao_prova ( -- o que o professor deu a cada critério que o livro deixa livre
  turma_id bigint, ciclo int, prova text, criterio text,
  pontos numeric(5,2) NOT NULL CHECK (pontos BETWEEN 0 AND 100),
  PRIMARY KEY (turma_id, ciclo, prova, criterio),
  FOREIGN KEY (turma_id, ciclo) REFERENCES turma_ciclo
);

CREATE TABLE observacao_boletim (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turma_id bigint NOT NULL, ciclo int NOT NULL,
  aluno_id bigint NOT NULL REFERENCES aluno,
  texto text NOT NULL CHECK (texto <> ''),
  por_id bigint NOT NULL REFERENCES colaborador, por text NOT NULL, em timestamptz NOT NULL,
  FOREIGN KEY (turma_id, ciclo) REFERENCES turma_ciclo
);
CREATE INDEX observacao_boletim_ix ON observacao_boletim (turma_id, ciclo, aluno_id);

CREATE TABLE fechamento ( -- sem linha, o livro está aberto
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turma_id bigint NOT NULL, ciclo int NOT NULL,
  finalizada_por text, finalizada_em timestamptz,
  revisada_por text, revisada_em timestamptz,
  confirmada_por text, confirmada_em timestamptz,
  reaberta boolean NOT NULL, -- depois de confirmada, até a nova confirmação
  conferir jsonb NOT NULL, -- alunos que já tinham seguido outro caminho quando o resultado mudou
  antes jsonb NOT NULL, -- resultado de cada aluno antes de reabrir
  versao int NOT NULL DEFAULT 0,
  UNIQUE (turma_id, ciclo),
  FOREIGN KEY (turma_id, ciclo) REFERENCES turma_ciclo,
  CHECK (revisada_em IS NULL OR finalizada_em IS NOT NULL),
  CHECK (confirmada_em IS NULL OR revisada_em IS NOT NULL),
  CHECK (NOT reaberta OR confirmada_em IS NULL)
);

CREATE TABLE resultado ( -- fotografia do fim do livro: não muda se o livro ou a turma mudarem
  turma_id bigint, ciclo int, aluno_id bigint REFERENCES aluno,
  ano int NOT NULL, idioma text NOT NULL, livro text NOT NULL, nivel text, professor text NOT NULL,
  media numeric(5,2) NOT NULL CHECK (media BETWEEN 0 AND 100),
  presencas int NOT NULL, faltas int NOT NULL, justificadas int NOT NULL,
  resultado text NOT NULL CHECK (resultado IN ('APROVADO','REPROVADO')),
  por text NOT NULL, em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (turma_id, ciclo, aluno_id),
  FOREIGN KEY (turma_id, ciclo) REFERENCES turma_ciclo
);
CREATE INDEX resultado_aluno_ix ON resultado (aluno_id);
