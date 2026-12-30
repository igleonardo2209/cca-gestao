-- Cria o banco e os dois usuários. Rodar uma vez, como administrador do PostgreSQL:
--   psql -v senha_dono=... -v senha_app=... -f criar-banco.sql
CREATE ROLE cca_dono LOGIN PASSWORD :'senha_dono';
CREATE ROLE cca_app LOGIN PASSWORD :'senha_app';
CREATE DATABASE cca OWNER cca_dono;
REVOKE ALL ON DATABASE cca FROM PUBLIC;
GRANT CONNECT ON DATABASE cca TO cca_app;
