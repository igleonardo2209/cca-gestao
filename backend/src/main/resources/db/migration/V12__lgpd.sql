-- Pedidos dos titulares e o esquecimento, a única mudança aceita no que já foi registrado.

CREATE TABLE pedido_lgpd (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo text NOT NULL CHECK (tipo IN ('ACESSO','EXPORTACAO','CORRECAO','EXCLUSAO')),
  titular_tipo text NOT NULL CHECK (titular_tipo IN ('alunos','responsaveis','equipe')),
  titular_id bigint NOT NULL,
  solicitante text NOT NULL, detalhe text NOT NULL, -- somem com a anonimização
  em timestamptz NOT NULL, prazo date NOT NULL,
  situacao text NOT NULL CHECK (situacao IN ('ABERTO','ATENDIDO','NEGADO')),
  resposta text NOT NULL, por text NOT NULL, concluido_em timestamptz,
  versao int NOT NULL DEFAULT 0,
  CHECK ((situacao = 'ABERTO') = (concluido_em IS NULL)),
  CHECK (situacao = 'ABERTO' OR resposta <> '')
);
CREATE INDEX pedido_lgpd_ix ON pedido_lgpd (titular_tipo, titular_id);

CREATE OR REPLACE FUNCTION bloquear_mudanca() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Só a função abaixo liga isto, e a aplicação não tem permissão de mudar a tabela por fora dela.
  IF TG_TABLE_NAME = 'auditoria' AND TG_OP = 'UPDATE'
      AND current_setting('cca.esquecendo', true) = 'sim' THEN
    RETURN NULL;
  END IF;
  RAISE EXCEPTION 'registro imutável';
END $$;

-- Tira os valores da pessoa da auditoria e dos documentos emitidos. Fica que houve a mudança, quando
-- e por quem. Roda com o dono do banco, e só para quem já foi anonimizado.
CREATE FUNCTION esquecer_pessoa(tipo text, pessoa bigint) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT (CASE tipo
      WHEN 'alunos' THEN EXISTS (SELECT 1 FROM aluno WHERE id = pessoa AND anonimizado)
      WHEN 'responsaveis' THEN EXISTS (SELECT 1 FROM responsavel WHERE id = pessoa AND anonimizado)
      ELSE false END) THEN
    RAISE EXCEPTION 'só depois de anonimizar o cadastro';
  END IF;
  PERFORM set_config('cca.esquecendo', 'sim', true);
  UPDATE auditoria SET campos = (
      SELECT jsonb_agg(jsonb_build_object('campo', c->'campo', 'de', null, 'para', null, 'oculto', true)
        ORDER BY n)
      FROM jsonb_array_elements(campos) WITH ORDINALITY AS x (c, n))
    WHERE pessoa_tipo = tipo AND pessoa_id = pessoa AND campos <> '[]';
  PERFORM set_config('cca.esquecendo', '', true);
  -- Do contrato (V14) ficam o número, as datas e os valores.
  UPDATE contrato c SET motivo = '', quadro = '', texto = '',
      pessoa = c.pessoa || jsonb_build_object('nome', 'Anonimizado', 'genero', '', 'cpf', '', 'rg', '',
        'orgao', '', 'estadoCivil', 'OUTRO', 'profissao', '', 'endereco', '', 'bairro', '',
        'cep', '', 'cidade', '', 'residencial', '', 'celular', '', 'referencia1', '',
        'referencia2', '', 'nascimento', left(c.pessoa->>'nascimento', 4) || '-01-01',
        'responsavel', CASE WHEN c.pessoa->>'responsavel' = '' THEN '' ELSE 'Anonimizado' END,
        'responsavelCpf', '', 'responsavelRg', '')
    WHERE CASE esquecer_pessoa.tipo WHEN 'alunos' THEN c.aluno_id ELSE c.responsavel_id END
      = esquecer_pessoa.pessoa;
  IF tipo = 'alunos' THEN
    UPDATE documento SET
      aluno = aluno || jsonb_build_object('nome', 'Anonimizado', 'cpf', '',
        'nascimento', left(aluno->>'nascimento', 4) || '-01-01'),
      conteudo = CASE WHEN conteudo ? 'boletins' THEN jsonb_set(conteudo, '{boletins}', coalesce((
          SELECT jsonb_agg(b || jsonb_build_object('observacoes', '[]'::jsonb,
            'aluno', (b->'aluno') || '{"nome": "Anonimizado"}') ORDER BY n)
          FROM jsonb_array_elements(conteudo->'boletins') WITH ORDINALITY AS x (b, n)), '[]'))
        WHEN conteudo ? 'aluno' THEN conteudo || '{"aluno": "Anonimizado"}' -- o nome no certificado
        ELSE conteudo END
      WHERE aluno_id = pessoa;
  END IF;
END $$;
REVOKE ALL ON FUNCTION esquecer_pessoa(text, bigint) FROM PUBLIC;
