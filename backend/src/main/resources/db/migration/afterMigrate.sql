-- Roda depois de cada atualização: a aplicação lê e grava, mas não muda a estrutura nem reescreve o histórico.
GRANT USAGE ON SCHEMA public TO ${aplicacao};
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${aplicacao};
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO ${aplicacao};
REVOKE UPDATE, DELETE ON auditoria, acesso_log, senha_historico, mudanca_configuracao, documento
  FROM ${aplicacao};
-- Do contrato emitido, só isto muda; o resto é o que foi assinado no papel.
REVOKE UPDATE, DELETE ON contrato FROM ${aplicacao};
GRANT UPDATE (situacao, assinado_em, motivo) ON contrato TO ${aplicacao};
REVOKE ALL ON flyway_schema_history FROM ${aplicacao};
REVOKE INSERT, DELETE ON perfil, ajuste_tv FROM ${aplicacao};
GRANT EXECUTE ON FUNCTION esquecer_pessoa(text, bigint) TO ${aplicacao};
