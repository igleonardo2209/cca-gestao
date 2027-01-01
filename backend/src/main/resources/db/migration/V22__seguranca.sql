-- O bloqueio por senha errada termina sozinho, e o acesso negado diz o que foi tentado (D148).
ALTER TABLE usuario ADD COLUMN bloqueado_ate timestamptz; -- vazio: só a direção desbloqueia
ALTER TABLE acesso_log ADD COLUMN rota text;              -- o modelo do endereço, sem número de cadastro
