package br.com.cca.gestao.compartilhado.privacidade;

import java.util.List;

/** Uma tabela do arquivo entregue ao titular. As telas traduzem o nome das colunas. */
public record Secao(String id, List<String> colunas, List<List<Object>> linhas) {}
