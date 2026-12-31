package br.com.cca.gestao.comunicados.aplicacao;

import br.com.cca.gestao.arquivos.aplicacao.Anexos;
import br.com.cca.gestao.arquivos.aplicacao.DonoDeAnexos;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.avisos.AvisosDoDia;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.comunicados.dominio.Comunicado;
import br.com.cca.gestao.comunicados.infra.ComunicadoRepository;
import br.com.cca.gestao.comunicados.infra.Leituras;
import br.com.cca.gestao.comunicados.infra.Leituras.Leitor;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.text.Collator;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** O mural da equipe. */
@Service
@Transactional
public class Comunicados implements AvisosDoDia, DonoDeAnexos {
  private static final String TIPO = "comunicado";
  private static final String VER = "comunicados:ver";
  private static final String EDITAR = "comunicados:editar";
  private static final String LEITURAS = "comunicados:leituras";
  private static final int TRECHO = 160;

  /**
   * @param agendado só quem publica vê, até chegar o dia
   * @param lidoEm quando a pessoa confirmou; {@code null} se ainda não
   * @param mudou o texto mudou depois da confirmação dela
   */
  public record Basico(
      long id,
      String titulo,
      LocalDate publicacao,
      Comunicado.Prioridade prioridade,
      String por,
      boolean agendado,
      boolean meu,
      Instant lidoEm,
      boolean mudou) {}

  public record Confirmacoes(long lidas, long total) {}

  /**
   * @param anexos quantos
   * @param confirmacoes {@code null} para quem não acompanha as leituras
   */
  public record Resumo(
      @JsonUnwrapped Basico basico, int anexos, String trecho, Confirmacoes confirmacoes) {}

  /**
   * @param versaoAnterior leu antes de o texto mudar
   */
  public record Leitura(String nome, Cargo cargo, Instant em, boolean versaoAnterior) {}

  public record Completo(
      @JsonUnwrapped Basico basico,
      String conteudo,
      List<Anexos.Anexo> anexos,
      Comunicado.Edicao edicao,
      List<Leitura> leituras) {}

  private final ComunicadoRepository comunicados;
  private final Leituras leituras;
  private final Avisos avisos;
  private final Auditoria auditoria;
  private final Anexos anexos;

  Comunicados(
      ComunicadoRepository comunicados,
      Leituras leituras,
      Avisos avisos,
      Auditoria auditoria,
      Anexos anexos) {
    this.anexos = anexos;
    this.comunicados = comunicados;
    this.leituras = leituras;
    this.avisos = avisos;
    this.auditoria = auditoria;
  }

  @Transactional(readOnly = true)
  public List<Resumo> listar(UsuarioAtual quem) {
    LocalDate ate = quem.pode(EDITAR) ? LocalDate.of(9999, 1, 1) : Datas.hoje();
    Map<Long, Instant> minhas = leituras.da(quem.id());
    boolean acompanha = quem.pode(LEITURAS);
    List<Leitor> leitores = acompanha ? leituras.leitores() : List.of();
    Map<Long, Map<Long, Instant>> todas = acompanha ? leituras.todas() : Map.of();
    List<Comunicado> achados = comunicados.ate(ate);
    var arquivos = anexos.de(TIPO, achados.stream().map(Comunicado::id).toList());
    return achados.stream()
        .map(c -> {
          Confirmacoes n = null;
          if (acompanha && c.publicado(Datas.hoje())) {
            var l = leiturasDe(c, leitores, todas.getOrDefault(c.id(), Map.of()));
            n =
                new Confirmacoes(
                    l.stream().filter(x -> x.em != null && !x.versaoAnterior).count(), l.size());
          }
          return new Resumo(
              basico(c, minhas.get(c.id()), quem),
              arquivos.getOrDefault(c.id(), List.of()).size(),
              trecho(c.dados().conteudo()),
              n);
        })
        .toList();
  }

  @Transactional(readOnly = true)
  public Completo ver(long id, UsuarioAtual quem) {
    return montar(achar(id, quem), quem);
  }

  /**
   * @param anexoIds {@code null} é sem anexos; ao alterar, deixa os que já tem
   */
  public Completo criar(Comunicado.Dados d, List<Long> anexoIds, UsuarioAtual quem) {
    Comunicado.Dados limpo = conferir(d);
    Falha.exigir(!d.publicacao().isBefore(Datas.hoje()));
    Comunicado c = comunicados.saveAndFlush(new Comunicado(limpo, quem.id(), quem.nome()));
    anexos.ligar(c.registro(), anexoIds, quem);
    avisos.haNovidade();
    return montar(c, quem);
  }

  public Completo alterar(long id, Comunicado.Dados d, List<Long> anexoIds, UsuarioAtual quem) {
    Comunicado c = achar(id, quem);
    Comunicado.Dados limpo = conferir(d);
    // Depois de publicado, a data não muda: as pessoas já receberam.
    Falha.exigir(
        c.publicado(Datas.hoje())
            ? d.publicacao().equals(c.dados().publicacao())
            : !d.publicacao().isBefore(Datas.hoje()));
    c.mudar(limpo, quem.nome(), Datas.hoje());
    comunicados.flush();
    anexos.ligar(c.registro(), anexoIds, quem);
    avisos.haNovidade();
    return montar(c, quem);
  }

  public void excluir(long id, UsuarioAtual quem) {
    Comunicado c = achar(id, quem);
    c.excluir(quem.nome());
    comunicados.flush();
    avisos.retirar(chave(c));
    avisos.haNovidade();
    auditoria.registrar(Auditoria.Acao.EXCLUIU, c.registro(), List.of());
  }

  /** Confirmar de novo só muda a hora se o texto mudou depois. */
  public Completo confirmarLeitura(long id, UsuarioAtual quem) {
    Comunicado c = achar(id, quem);
    if (!c.publicado(Datas.hoje()) || meu(c, quem)) throw new Falha(409, "conflito");
    Instant antes = leituras.doComunicado(id).get(quem.id());
    if (antes == null || c.mudouDepoisDe(antes))
      leituras.confirmar(id, quem.id(), Instant.now().truncatedTo(ChronoUnit.MICROS));
    avisos.marcarLido(chave(c), quem);
    return montar(c, quem);
  }

  /** Os que a pessoa precisa conhecer: já publicados, escritos por outra e ainda não lidos. */
  @Override
  @Transactional(readOnly = true)
  public List<Aviso> novos(UsuarioAtual quem, Set<String> ja) {
    if (!quem.pode(VER)) return List.of();
    Map<Long, Instant> lidos = leituras.da(quem.id());
    return comunicados.ate(Datas.hoje()).reversed().stream()
        .filter(c -> !meu(c, quem) && !lidos.containsKey(c.id()) && !ja.contains(chave(c)))
        .map(c ->
            new Aviso(
                Aviso.Tipo.COMUNICADO,
                c.dados().prioridade() == Comunicado.Prioridade.URGENTE
                    ? "COMUNICADO_URGENTE"
                    : "COMUNICADO",
                Map.of("titulo", c.dados().titulo()),
                "/comunicados/" + c.id(),
                chave(c)))
        .toList();
  }

  /** O anexo abre para quem vê o comunicado. */
  @Override
  @Transactional(readOnly = true)
  public boolean abre(long id, UsuarioAtual quem) {
    return quem.pode(VER) && visivel(id, quem).isPresent();
  }

  @Override
  public String tipo() {
    return TIPO;
  }

  private static String chave(Comunicado c) {
    return "comunicado:" + c.id();
  }

  private static boolean meu(Comunicado c, UsuarioAtual quem) {
    return c.autorId() == quem.id();
  }

  private Comunicado achar(long id, UsuarioAtual quem) {
    return visivel(id, quem).orElseThrow(Falha::naoEncontrado);
  }

  private Optional<Comunicado> visivel(long id, UsuarioAtual quem) {
    return comunicados.achar(id).filter(c -> c.publicado(Datas.hoje()) || quem.pode(EDITAR));
  }

  private static Comunicado.Dados conferir(Comunicado.Dados d) {
    var limpo =
        new Comunicado.Dados(
            d.titulo().strip(), d.conteudo().strip(), d.publicacao(), d.prioridade());
    Falha.exigir(!limpo.titulo().isEmpty() && !limpo.conteudo().isEmpty());
    return limpo;
  }

  private static Basico basico(Comunicado c, Instant lidoEm, UsuarioAtual quem) {
    Comunicado.Dados d = c.dados();
    return new Basico(
        c.id(),
        d.titulo(),
        d.publicacao(),
        d.prioridade(),
        c.por(),
        !c.publicado(Datas.hoje()),
        meu(c, quem),
        lidoEm,
        c.mudouDepoisDe(lidoEm));
  }

  private Completo montar(Comunicado c, UsuarioAtual quem) {
    Map<Long, Instant> todas = leituras.doComunicado(c.id());
    return new Completo(
        basico(c, todas.get(quem.id()), quem),
        c.dados().conteudo(),
        anexos.de(TIPO, c.id()),
        c.edicao(),
        quem.pode(LEITURAS) && c.publicado(Datas.hoje())
            ? leiturasDe(c, leituras.leitores(), todas)
            : null);
  }

  /** Quem perdeu o acesso sem ler não fica como pendente. */
  private static List<Leitura> leiturasDe(
      Comunicado c, List<Leitor> leitores, Map<Long, Instant> lidas) {
    return leitores.stream()
        .filter(l -> l.usuarioId() != c.autorId())
        .filter(l -> l.liberado() || lidas.containsKey(l.usuarioId()))
        .map(l -> {
          Instant em = lidas.get(l.usuarioId());
          return new Leitura(l.nome(), l.cargo(), em, c.mudouDepoisDe(em));
        })
        .sorted(Comparator.comparing(Leitura::nome, Collator.getInstance(Locale.of("pt", "BR"))))
        .toList();
  }

  /** Uma linha só, cortada no fim de uma palavra. */
  private static String trecho(String texto) {
    String linha = texto.replaceAll("\\s+", " ").strip();
    return linha.length() <= TRECHO
        ? linha
        : linha.substring(0, TRECHO).replaceFirst("\\s+\\S*$", "") + "…";
  }
}
