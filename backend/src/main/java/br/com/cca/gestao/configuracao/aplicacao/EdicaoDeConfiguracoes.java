package br.com.cca.gestao.configuracao.aplicacao;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.auditoria.CampoAuditado;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.configuracao.dominio.Imagem;
import br.com.cca.gestao.configuracao.infra.ConfiguracaoNoBanco;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

/** A página de configurações: cada parte é gravada sozinha e guarda o próprio histórico. */
@Service
@Transactional
public class EdicaoDeConfiguracoes {
  private static final List<String> SECOES =
      List.of("instituicao", "documentos", "regras", "idiomas", "seguranca", "contrato");

  /** Na auditoria, destes só se diz que mudaram. */
  private static final Set<String> OCULTOS = Set.of("endereco", "logo", "informacoes");

  public record Registro(Instant em, String por, JsonNode mudancas) {}

  public record Pagina(
      Instituicao instituicao,
      Impressos documentos,
      Map<String, Integer> regras,
      Map<String, Integer> seguranca,
      List<IdiomasDaEscola.Ensinado> idiomas,
      Map<String, List<Registro>> historico) {}

  private final Configuracoes atuais;
  private final ConfiguracaoNoBanco banco;
  private final IdiomasDaEscola idiomas;
  private final Auditoria auditoria;
  private final Fila fila;

  EdicaoDeConfiguracoes(
      Configuracoes atuais,
      ConfiguracaoNoBanco banco,
      IdiomasDaEscola idiomas,
      Auditoria auditoria,
      Fila fila) {
    this.atuais = atuais;
    this.banco = banco;
    this.idiomas = idiomas;
    this.auditoria = auditoria;
    this.fila = fila;
  }

  @Transactional(readOnly = true)
  public Pagina ver() {
    Map<String, List<Registro>> historico = new LinkedHashMap<>();
    SECOES.forEach(s -> historico.put(s, new ArrayList<>()));
    for (var r : banco.historico())
      historico.get(r.secao()).add(new Registro(r.em(), r.por(), r.mudancas()));
    return new Pagina(
        atuais.instituicao(),
        atuais.impressos(),
        atuais.numeros(Numeros.REGRAS),
        atuais.numeros(Numeros.SEGURANCA),
        idiomas.todos(),
        historico);
  }

  public Pagina gravar(Instituicao enviada, UsuarioAtual quem) {
    Instituicao d = enviada.limpa();
    Falha.exigir(d.valida());
    if (d.logo() != null && !Imagem.valida(d.logo())) throw new Falha(400, "logo_invalida");
    fila.entrar();
    Instituicao a = atuais.instituicao();
    List<Mudanca> l = new ArrayList<>();
    l.add(Mudanca.de("nomeFantasia", a.nomeFantasia(), d.nomeFantasia()));
    l.add(Mudanca.de("razaoSocial", a.razaoSocial(), d.razaoSocial()));
    l.add(Mudanca.de("cnpj", a.cnpj(), d.cnpj()));
    l.add(Mudanca.de("telefone", a.telefone(), d.telefone()));
    l.add(Mudanca.de("email", a.email(), d.email()));
    l.add(Mudanca.de("responsavel", a.responsavel(), d.responsavel()));
    l.add(Mudanca.de("cargoResponsavel", a.cargoResponsavel(), d.cargoResponsavel()));
    l.add(Mudanca.de("informacoes", a.informacoes(), d.informacoes()));
    l.add(Mudanca.de("endereco", a.endereco().emLinha(), d.endereco().emLinha()));
    // O CEP não aparece na linha do endereço, e a mudança só dele também precisa ficar registrada.
    if (!a.endereco().equals(d.endereco()) && !l.getLast().mudou())
      l.add(Mudanca.trocado("endereco"));
    if (!Objects.equals(a.logo(), d.logo())) l.add(Mudanca.trocado("logo"));
    return concluir("instituicao", d, l, quem);
  }

  public Pagina gravar(Impressos enviados, UsuarioAtual quem) {
    Impressos d = enviados.limpos();
    Falha.exigir(d.validos());
    fila.entrar();
    Impressos a = atuais.impressos();
    List<Mudanca> l = new ArrayList<>();
    l.add(Mudanca.de("cabecalho", a.cabecalho(), d.cabecalho()));
    l.add(Mudanca.de("rodape", a.rodape(), d.rodape()));
    itens(l, "boletins", a.boletins(), d.boletins());
    itens(l, "certificados", a.certificados(), d.certificados());
    return concluir("documentos", d, l, quem);
  }

  private static void itens(
      List<Mudanca> l, String campo, List<Impressos.Item> de, List<Impressos.Item> para) {
    for (Impressos.Item i : Impressos.Item.values())
      l.add(Mudanca.doItem(campo, i.nome(), de.contains(i), para.contains(i)));
  }

  public Pagina gravarRegras(Map<String, Object> enviadas, UsuarioAtual quem) {
    return gravar(Numeros.REGRAS, enviadas, quem);
  }

  public Pagina gravarSeguranca(Map<String, Object> enviada, UsuarioAtual quem) {
    return gravar(Numeros.SEGURANCA, enviada, quem);
  }

  private Pagina gravar(Numeros quais, Map<String, Object> enviados, UsuarioAtual quem) {
    Map<String, Integer> d = quais.conferir(enviados);
    fila.entrar();
    return concluir(quais.chave(), d, Numeros.comparar(atuais.numeros(quais), d), quem);
  }

  public Pagina gravar(List<IdiomasDaEscola.Ensinado> novos, UsuarioAtual quem) {
    fila.entrar();
    // Cada idioma tem a própria auditoria.
    anotar("idiomas", idiomas.gravar(novos), quem);
    return ver();
  }

  private Pagina concluir(String secao, Object valor, List<Mudanca> todas, UsuarioAtual quem) {
    List<Mudanca> l = anotar(secao, todas, quem);
    if (!l.isEmpty()) {
      banco.gravar(secao, valor);
      auditoria.registrar(
          Auditoria.Acao.ALTEROU,
          new Auditavel.Registro(
              "configuracoes", "configuracao", secao, null, null, "", "/configuracoes"),
          auditados(l));
    }
    return ver();
  }

  private List<Mudanca> anotar(String secao, List<Mudanca> todas, UsuarioAtual quem) {
    List<Mudanca> l = todas.stream().filter(Mudanca::mudou).toList();
    if (!l.isEmpty()) banco.anotar(secao, l, quem.nome());
    return l;
  }

  /** Um registro por campo: das escolhas de um papel, só as que saíram e as que entraram. */
  private static List<CampoAuditado> auditados(List<Mudanca> l) {
    return l.stream()
        .collect(Collectors.groupingBy(Mudanca::chave, LinkedHashMap::new, Collectors.toList()))
        .entrySet()
        .stream()
        .map(e -> auditado(e.getKey(), e.getValue()))
        .toList();
  }

  private static CampoAuditado auditado(String campo, List<Mudanca> l) {
    if (OCULTOS.contains(campo)) return new CampoAuditado(campo, null, null, true);
    if (l.getFirst().item() == null)
      return new CampoAuditado(campo, l.getFirst().de(), l.getFirst().para(), null);
    return new CampoAuditado(campo, itens(l, false), itens(l, true), null);
  }

  private static String itens(List<Mudanca> l, boolean entrou) {
    String s =
        l.stream()
            .filter(m -> m.para().equals(entrou))
            .map(Mudanca::parte)
            .collect(Collectors.joining(", "));
    return s.isEmpty() ? null : s;
  }
}
