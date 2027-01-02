-- O pagamento do próximo livro, no mesmo pedido que a folha do gerador acompanha (D149).
ALTER TABLE pedido_livro
  ADD COLUMN valor int CHECK (valor BETWEEN 0 AND 1000000), -- em centavos
  ADD COLUMN pagador text CHECK (length(pagador) BETWEEN 1 AND 120),
  ADD COLUMN forma text
    CHECK (forma IN ('PIX','DINHEIRO','CREDITO','DEBITO','BOLETO','TRANSFERENCIA')),
  ADD COLUMN pedido_em date,
  ADD CHECK (num_nonnulls(valor, pagador, forma, pedido_em) IN (0, 4));
CREATE UNIQUE INDEX pedido_livro_pago_uk ON pedido_livro (aluno_id, livro_id)
  WHERE pedido_em IS NOT NULL;
