-- Painéis da TV: o que passa, por quanto tempo, e os avisos escritos para a recepção.

CREATE TABLE ajuste_tv ( -- uma linha só
  id int PRIMARY KEY CHECK (id = 1),
  aniversariantes boolean NOT NULL, avisos boolean NOT NULL,
  champions boolean NOT NULL, eventos boolean NOT NULL,
  idade boolean NOT NULL, -- de quem faz aniversário, alunos e equipe
  segundos int NOT NULL CHECK (segundos BETWEEN 10 AND 120),
  versao int NOT NULL DEFAULT 0
);
INSERT INTO ajuste_tv VALUES (1, true, true, true, true, true, 20);

CREATE TABLE aviso_tv (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  texto text NOT NULL CHECK (texto <> '' AND length(texto) <= 200),
  inicio date NOT NULL,
  fim date CHECK (fim >= inicio), -- vazio: fica até alguém apagar
  por text NOT NULL,
  versao int NOT NULL DEFAULT 0
);
