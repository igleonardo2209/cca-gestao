package br.com.cca.gestao.backups.aplicacao;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * O que a cópia tem dentro, para o ensaio comparar depois de restaurar. Vai no começo do arquivo.
 *
 * @param estrutura versão do banco
 * @param linhas quantas cada tabela tinha
 * @param arquivos chaves dos anexos e fotos em uso
 * @param fora as que não entraram: sumiram do disco, ou foram apagadas durante a cópia
 */
record Conteudo(
    Instant inicio,
    String estrutura,
    Map<String, Long> linhas,
    List<String> arquivos,
    List<String> fora) {}
