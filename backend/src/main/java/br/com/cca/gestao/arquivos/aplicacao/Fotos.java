package br.com.cca.gestao.arquivos.aplicacao;

import br.com.cca.gestao.arquivos.dominio.Retrato;
import br.com.cca.gestao.arquivos.infra.Armazem;
import br.com.cca.gestao.arquivos.infra.FotosNoBanco;
import br.com.cca.gestao.arquivos.infra.FotosNoBanco.Guardada;
import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.erro.Falha;
import java.util.Base64;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Uma foto por cadastro. Quem pode ver ou trocar é decidido pelo módulo da pessoa, que também a
 * trava antes: duas trocas ao mesmo tempo deixariam uma imagem perdida no disco.
 */
@Service
@Transactional(propagation = Propagation.MANDATORY)
public class Fotos {
  public enum Dono {
    ALUNO,
    EQUIPE
  }

  /** O que as telas usam para saber se a foto mudou; 0 é sem foto. */
  public record Versao(long foto) {}

  /** Cerca de 220 KB de imagem. As telas mandam bem menos. */
  public static final int MAX_TEXTO = 300_000;

  private static final String INICIO = "data:image/jpeg;base64,";

  private final FotosNoBanco fotos;
  private final Armazem armazem;
  private final Auditoria auditoria;

  Fotos(FotosNoBanco fotos, Armazem armazem, Auditoria auditoria) {
    this.fotos = fotos;
    this.armazem = armazem;
    this.auditoria = auditoria;
  }

  @Transactional(readOnly = true)
  public long versao(Dono dono, long id) {
    return fotos.achar(dono.name(), id).map(Guardada::versao).orElse(0L);
  }

  /** Quem não tem foto fica de fora: use {@code getOrDefault(id, 0L)}. */
  @Transactional(readOnly = true)
  public Map<Long, Long> versoes(Dono dono, Collection<Long> ids) {
    return fotos.versoes(dono.name(), ids);
  }

  public byte[] ler(Dono dono, long id) {
    return fotos
        .achar(dono.name(), id)
        .flatMap(f -> armazem.ler(f.chave()))
        .orElseThrow(Falha::naoEncontrado);
  }

  /**
   * @param imagem como as telas mandam: {@code data:image/jpeg;base64,…}
   */
  public Versao gravar(Dono dono, Auditavel.Registro pessoa, String imagem) {
    byte[] limpa = Retrato.regravar(bytes(imagem)).orElseThrow(Falha::invalido);
    Optional<Guardada> antes = fotos.achar(dono.name(), pessoa.pessoaId());
    long versao = Math.max(System.currentTimeMillis(), antes.map(Guardada::versao).orElse(0L) + 1);
    fotos.gravar(dono.name(), pessoa.pessoaId(), versao, armazem.guardar(limpa));
    antes.map(Guardada::chave).ifPresent(armazem::apagar);
    auditar(antes.isPresent() ? Auditoria.Acao.ALTEROU : Auditoria.Acao.CRIOU, pessoa);
    return new Versao(versao);
  }

  /** Devolve se havia foto. */
  public boolean apagar(Dono dono, Auditavel.Registro pessoa) {
    Optional<Guardada> antes = fotos.achar(dono.name(), pessoa.pessoaId());
    if (antes.isEmpty()) return false;
    fotos.apagar(dono.name(), pessoa.pessoaId());
    armazem.apagar(antes.get().chave());
    auditar(Auditoria.Acao.EXCLUIU, pessoa);
    return true;
  }

  private static byte[] bytes(String imagem) {
    Falha.exigir(imagem.length() <= MAX_TEXTO && imagem.startsWith(INICIO));
    try {
      return Base64.getDecoder().decode(imagem.substring(INICIO.length()));
    } catch (IllegalArgumentException e) {
      throw Falha.invalido();
    }
  }

  /** Diz de quem é a foto e quem mexeu, sem a imagem. */
  private void auditar(Auditoria.Acao acao, Auditavel.Registro p) {
    auditoria.registrar(
        acao,
        new Auditavel.Registro(
            "fotos",
            "foto",
            p.pessoaTipo() + "-" + p.pessoaId(),
            p.pessoaTipo(),
            p.pessoaId(),
            "",
            p.rota()),
        List.of());
  }
}
