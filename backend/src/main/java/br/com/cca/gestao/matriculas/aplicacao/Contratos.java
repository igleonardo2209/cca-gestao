package br.com.cca.gestao.matriculas.aplicacao;

import br.com.cca.gestao.arquivos.aplicacao.Anexos;
import br.com.cca.gestao.arquivos.aplicacao.DonoDeAnexos;
import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.auditoria.CampoAuditado;
import br.com.cca.gestao.compartilhado.auditoria.Consultas;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import br.com.cca.gestao.matriculas.infra.ContratosNoBanco;
import br.com.cca.gestao.matriculas.infra.ContratosNoBanco.Emitido;
import br.com.cca.gestao.matriculas.infra.ContratosNoBanco.Escrito;
import br.com.cca.gestao.matriculas.infra.Cursos;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

/** Emitir, ver, registrar a assinatura do papel e cancelar. */
@Service
@Transactional
public class Contratos implements DonoDeAnexos {
  private static final String TIPO = "contrato";
  private static final int MAX_MOTIVO = 500;

  /** Fotos ou PDF do contrato assinado. */
  private static final Set<String> COPIAS = Set.of("pdf", "jpg", "jpeg", "png");

  /**
   * @param id {@code null} na prévia, como o número
   * @param logo a atual da escola: não fica guardada em cada contrato porque é grande
   */
  public record Aberto(
      Long id,
      String numero,
      long alunoId,
      PedidoDeContrato.Tipo tipo,
      int ano,
      String idioma,
      String livro,
      String campanha,
      LocalDate data,
      JsonNode empresa,
      JsonNode pessoa,
      String modelo,
      JsonNode condicoes,
      String quadro,
      String texto,
      String situacao,
      LocalDate assinadoEm,
      String motivo,
      String por,
      String logo,
      List<Anexos.Anexo> anexos) {
    /** Sem dado pessoal em registro que imprima o objeto. */
    @Override
    public String toString() {
      return "Contrato[" + numero + "]";
    }
  }

  private final RedatorDeContratos redator;
  private final ContratosNoBanco banco;
  private final Cursos cursos;
  private final Configuracoes configuracoes;
  private final Anexos anexos;
  private final Movimentos movimentos;
  private final Auditoria auditoria;
  private final Consultas consultas;
  private final Fila fila;

  Contratos(
      RedatorDeContratos redator,
      ContratosNoBanco banco,
      Cursos cursos,
      Configuracoes configuracoes,
      Anexos anexos,
      Movimentos movimentos,
      Auditoria auditoria,
      Consultas consultas,
      Fila fila) {
    this.redator = redator;
    this.banco = banco;
    this.cursos = cursos;
    this.configuracoes = configuracoes;
    this.anexos = anexos;
    this.movimentos = movimentos;
    this.auditoria = auditoria;
    this.consultas = consultas;
    this.fila = fila;
  }

  @Transactional(readOnly = true)
  public List<Cursos.ParaContrato> alunos() {
    return cursos.alunos();
  }

  @Transactional(readOnly = true)
  public List<ContratoResumo> doAluno(long alunoId) {
    redator.aluno(alunoId);
    return banco.doAluno(alunoId);
  }

  /** Não numera nem guarda. Mostra os dados do aluno, e por isso conta como consulta. */
  public Aberto previa(PedidoDeContrato p, UsuarioAtual quem) {
    Escrito c = redator.escrever(p, quem);
    consultas.registrar(Preenchimento.doAluno(p.alunoId()));
    return montar(null, null, c, "EMITIDO", null, "", List.of());
  }

  public Aberto emitir(PedidoDeContrato p, UsuarioAtual quem) {
    // A fila evita o mesmo número duas vezes e o cadastro mudar no meio da emissão.
    fila.entrar();
    long id = banco.gravar(redator.escrever(p, quem), quem.id());
    Emitido c = banco.achar(id).orElseThrow();
    anotar(c, "CONTRATO_" + p.tipo(), quem);
    auditoria.registrar(Auditoria.Acao.CRIOU, registro(c), List.of());
    return abrir(c);
  }

  public Aberto ver(long id) {
    Emitido c = banco.achar(id).orElseThrow(Falha::naoEncontrado);
    consultas.registrar(registro(c));
    return abrir(c);
  }

  /** A assinatura é no papel. A cópia pode vir depois, e a data pode ser corrigida. */
  public Aberto assinar(long id, String quando, List<Long> copias, UsuarioAtual quem) {
    Emitido c = valendo(id);
    LocalDate data = Datas.obrigatoria(quando);
    Falha.exigir(
        !data.isBefore(c.contrato().data())
            && !data.isAfter(Datas.hoje())
            && new HashSet<>(copias).size() == copias.size());
    anexos.ligar(registro(c), copias, quem);
    Falha.exigir(anexos.de(TIPO, id).stream().allMatch(a -> COPIAS.contains(extensao(a.nome()))));
    banco.assinar(id, data);
    if (!c.situacao().equals("ASSINADO")) anotar(c, "CONTRATO_ASSINADO", quem);
    if (!data.equals(c.assinadoEm()))
      auditoria.registrar(
          Auditoria.Acao.ALTEROU,
          registro(c),
          List.of(
              new CampoAuditado(
                  "assinadoEm",
                  c.assinadoEm() == null ? null : c.assinadoEm().toString(),
                  data.toString(),
                  null)));
    return abrir(banco.achar(id).orElseThrow());
  }

  public Aberto cancelar(long id, String motivo, UsuarioAtual quem) {
    Emitido c = valendo(id);
    String texto = motivo.strip();
    Falha.exigir(!texto.isEmpty() && texto.length() <= MAX_MOTIVO);
    banco.cancelar(id, texto);
    anotar(c, "CONTRATO_CANCELADO", quem);
    auditoria.registrar(
        Auditoria.Acao.ALTEROU,
        registro(c),
        List.of(
            new CampoAuditado("situacao", c.situacao(), "CANCELADO", null),
            new CampoAuditado("motivo", null, texto, null)));
    return abrir(banco.achar(id).orElseThrow());
  }

  private Emitido valendo(long id) {
    Emitido c = banco.travar(id).orElseThrow(Falha::naoEncontrado);
    if (c.cancelado()) throw new Falha(409, "contrato_cancelado");
    return c;
  }

  @Override
  public String tipo() {
    return TIPO;
  }

  /** Os mesmos que veem os contratos. */
  @Override
  public boolean abre(long registroId, UsuarioAtual quem) {
    return quem.pode("matriculas:ver");
  }

  /** A cópia assinada tem CPF, endereço e valores, como o contrato. */
  @Override
  public void aberto(long registroId) {
    banco.achar(registroId).map(Contratos::registro).ifPresent(consultas::registrar);
  }

  private static String extensao(String nome) {
    return nome.substring(nome.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
  }

  private void anotar(Emitido c, String tipo, UsuarioAtual quem) {
    movimentos.anotar(
        Movimentos.Ficha.ALUNO,
        c.contrato().alunoId(),
        tipo,
        Map.of("numero", c.numero()),
        quem.nome());
  }

  private Aberto abrir(Emitido c) {
    return montar(
        c.id(),
        c.numero(),
        c.contrato(),
        c.situacao(),
        c.assinadoEm(),
        c.motivo(),
        anexos.de(TIPO, c.id()));
  }

  private Aberto montar(
      Long id,
      String numero,
      Escrito c,
      String situacao,
      LocalDate assinadoEm,
      String motivo,
      List<Anexos.Anexo> copias) {
    return new Aberto(
        id,
        numero,
        c.alunoId(),
        c.tipo(),
        c.ano(),
        c.idioma(),
        c.livro(),
        c.campanha(),
        c.data(),
        c.empresa(),
        c.pessoa(),
        c.modelo(),
        c.condicoes(),
        c.quadro(),
        c.texto(),
        situacao,
        assinadoEm,
        motivo,
        c.por(),
        configuracoes.instituicao().logo(),
        copias);
  }

  private static Auditavel.Registro registro(Emitido c) {
    return new Auditavel.Registro(
        "matriculas",
        TIPO,
        "" + c.id(),
        "alunos",
        c.contrato().alunoId(),
        c.numero(),
        "/matriculas/" + c.id());
  }
}
