package br.com.cca.gestao.arquivos.aplicacao;

import br.com.cca.gestao.arquivos.dominio.TipoDeArquivo;
import br.com.cca.gestao.arquivos.infra.Antivirus;
import br.com.cca.gestao.arquivos.infra.Armazem;
import br.com.cca.gestao.arquivos.infra.ArquivosNoBanco;
import br.com.cca.gestao.arquivos.infra.ArquivosNoBanco.Guardado;
import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.auditoria.CampoAuditado;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionOperations;

/**
 * Anexos dos registros. O envio vem antes: o arquivo fica solto, só para quem enviou, até o
 * registro ser salvo com ele.
 */
@Service
public class Anexos {
  public static final int MAXIMO = 5;
  public static final int MAX_BYTES = 10 * 1024 * 1024;
  private static final int MAX_NOME = 120;

  /** Soltos ao mesmo tempo, por pessoa: impede encher o disco sem salvar nada. */
  private static final int MAX_SOLTOS = 50;

  public record Anexo(long id, String nome, int tamanho) {}

  public record Aberto(String nome, byte[] conteudo) {}

  private final ArquivosNoBanco arquivos;
  private final Armazem armazem;
  private final Antivirus antivirus;
  private final Auditoria auditoria;
  private final ObjectProvider<DonoDeAnexos> donos;
  private final ApplicationEventPublisher eventos;
  private final TransactionOperations transacao;

  Anexos(
      ArquivosNoBanco arquivos,
      Armazem armazem,
      Antivirus antivirus,
      Auditoria auditoria,
      ObjectProvider<DonoDeAnexos> donos,
      ApplicationEventPublisher eventos,
      TransactionOperations transacao) {
    this.arquivos = arquivos;
    this.armazem = armazem;
    this.antivirus = antivirus;
    this.auditoria = auditoria;
    this.donos = donos;
    this.eventos = eventos;
    this.transacao = transacao;
  }

  /** O antivírus demora: roda antes de ocupar uma conexão com o banco. */
  public Anexo enviar(String nomeEnviado, byte[] conteudo, UsuarioAtual quem) {
    String nome = limpar(nomeEnviado);
    if (!TipoDeArquivo.aceito(nome)) throw new Falha(400, "arquivo_tipo");
    if (conteudo.length == 0) throw new Falha(400, "arquivo_ilegivel");
    if (conteudo.length > MAX_BYTES) throw new Falha(400, "arquivo_grande");
    if (arquivos.soltosDe(quem.id()) >= MAX_SOLTOS) throw new Falha(429, "muitas_tentativas");
    if (!TipoDeArquivo.confere(nome, conteudo)) throw new Falha(400, "arquivo_conteudo");
    switch (antivirus.conferir(conteudo)) {
      case LIMPO -> {}
      case PERIGOSO -> {
        eventos.publishEvent(new ArquivoPerigoso(quem.id(), quem.aparelho().nome()));
        throw new Falha(400, "arquivo_perigoso");
      }
      case FORA_DO_AR -> throw new Falha(503, "antivirus_fora");
    }
    return transacao.execute(t -> {
      long id = arquivos.criar(armazem.guardar(conteudo), nome, conteudo.length, quem.id());
      auditoria.registrar(
          Auditoria.Acao.CRIOU,
          new Auditavel.Registro("arquivos", "arquivo", "" + id, null, null, nome, null),
          List.of());
      return new Anexo(id, nome, conteudo.length);
    });
  }

  /** Só o nome, sem pasta nem caractere invisível. O fim fica, porque tem a extensão. */
  private static String limpar(String nome) {
    String n =
        (nome == null ? "" : nome)
            .replaceAll("[\\p{Cntrl}\\p{Cf}]", "")
            .replaceAll("^.*[/\\\\]", "")
            .strip();
    return n.substring(Math.max(0, n.length() - MAX_NOME)).strip();
  }

  /** Fora do alcance da pessoa é o mesmo que não existir. */
  @Transactional
  public Aberto abrir(long id, UsuarioAtual quem) {
    Guardado a = arquivos.achar(id).orElseThrow(Falha::naoEncontrado);
    if (a.solto()) {
      if (a.usuarioId() != quem.id()) throw Falha.naoEncontrado();
    } else {
      donos.stream()
          .filter(d -> d.tipo().equals(a.donoTipo()) && d.abre(a.donoId(), quem))
          .findFirst()
          .orElseThrow(Falha::naoEncontrado)
          .aberto(a.donoId());
    }
    return new Aberto(a.nome(), armazem.ler(a.chave()).orElseThrow(Falha::naoEncontrado));
  }

  @Transactional(readOnly = true)
  public List<Anexo> de(String tipo, long registro) {
    return de(tipo, List.of(registro)).getOrDefault(registro, List.of());
  }

  @Transactional(readOnly = true)
  public Map<Long, List<Anexo>> de(String tipo, Collection<Long> registros) {
    return arquivos.de(tipo, registros).stream()
        .collect(
            Collectors.groupingBy(
                Guardado::donoId, Collectors.mapping(Anexos::anexo, Collectors.toList())));
  }

  /**
   * Deixa o registro com estes anexos. Só vale o que a própria pessoa enviou ou o que ele já tinha.
   *
   * @param ids {@code null} não mexe nos que existem
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public void ligar(Auditavel.Registro registro, List<Long> ids, UsuarioAtual quem) {
    if (ids == null) return;
    Set<Long> pedidos = new HashSet<>(ids);
    Falha.exigir(pedidos.size() <= MAXIMO);
    String tipo = registro.tipo();
    long dono = Long.parseLong(registro.id());
    List<Guardado> l = arquivos.travar(tipo, dono, pedidos);
    List<Guardado> antes = l.stream().filter(a -> a.de(tipo, dono)).toList();
    List<Guardado> depois = l.stream().filter(a -> pedidos.contains(a.id())).toList();
    Falha.exigir(depois.size() == pedidos.size());
    Falha.exigir(
        depois.stream()
            .allMatch(a -> a.de(tipo, dono) || (a.solto() && a.usuarioId() == quem.id())));
    if (antes.equals(depois)) return;
    depois.stream().filter(Guardado::solto).forEach(a -> arquivos.ligar(a.id(), tipo, dono));
    antes.stream().filter(a -> !depois.contains(a)).forEach(a -> arquivos.soltar(a.id()));
    auditoria.registrar(
        Auditoria.Acao.ALTEROU,
        registro,
        List.of(new CampoAuditado("anexoIds", nomes(antes), nomes(depois), null)));
  }

  /** Sai na hora, sem o dia de espera: é para dado pessoal que precisa sumir. */
  @Transactional(propagation = Propagation.MANDATORY)
  public void apagarDe(String tipo, Collection<Long> registros) {
    arquivos.apagarDe(tipo, registros).forEach(armazem::apagar);
  }

  /** O que foi enviado e não ficou em nenhum registro sai depois de um dia. */
  @Scheduled(fixedDelayString = "PT1H", initialDelayString = "PT5M")
  @Transactional
  public void limparSoltos() {
    arquivos.apagarSoltos().forEach(armazem::apagar);
  }

  private static String nomes(List<Guardado> l) {
    return l.isEmpty() ? null : l.stream().map(Guardado::nome).collect(Collectors.joining(", "));
  }

  private static Anexo anexo(Guardado a) {
    return new Anexo(a.id(), a.nome(), a.tamanho());
  }
}
