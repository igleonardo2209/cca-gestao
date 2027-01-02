CREATE TABLE dashboard_escolha ( -- sem linha, a pessoa usa o padrão do cargo
  usuario_id bigint PRIMARY KEY REFERENCES usuario ON DELETE CASCADE,
  escolhas jsonb NOT NULL
);
