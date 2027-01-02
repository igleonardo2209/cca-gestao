package br.com.cca.gestao.documentos.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.Identidade;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.ParaDocumento;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.ParaEscolha;
import br.com.cca.gestao.avaliacoes.aplicacao.HistoricoDoAluno.LivroTerminado;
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
import br.com.cca.gestao.configuracao.aplicacao.Instituicao;
import br.com.cca.gestao.configuracao.aplicacao.Papel;
import br.com.cca.gestao.documentos.infra.Emitidos;
import br.com.cca.gestao.documentos.infra.Emitidos.Emitido;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * Declarações, certificados e históricos. Guarda o que o documento dizia no dia, não o PDF: a
 * segunda via sai igual à primeira.
 */
@Service
@Transactional
public class Documentos {
  public record Assinatura(String nome, String cargo) {}

  /** O que vem da escola. Guardado sem a logo, que é grande: a segunda via usa a atual. */
  private record DaEscola(String cidade, Papel escola, Assinatura assinatura) {}

  /**
   * @param id {@code null} na prévia, como o número
   * @param valido falso quando o resultado que o certificado atesta foi reaberto ou mudou
   */
  public record Documento(
      Long id,
      String numero,
      LocalDate data,
      String cidade,
      JsonNode escola,
      JsonNode assinatura,
      JsonNode aluno,
      JsonNode conteudo,
      String por,
      boolean valido) {
    /** Sem dado pessoal em registro que imprima o objeto. */
    @Override
    public String toString() {
      return "Documento[" + numero + "]";
    }
  }

  public record Concluido(String chave, String idioma, String livro, String nivel, LocalDate em) {}

  public record Opcoes(
      ParaEscolha aluno, boolean matricula, boolean historico, List<Concluido> concluidos) {}

  private final CadastroDeAlunos alunos;
  private final Redator redator;
  private final Configuracoes configuracoes;
  private final Emitidos emitidos;
  private final Movimentos movimentos;
  private final Auditoria auditoria;
  private final Consultas consultas;
  private final Fila fila;
  private final JsonMapper json;

  Documentos(
      CadastroDeAlunos alunos,
      Redator redator,
      Configuracoes configuracoes,
      Emitidos emitidos,
      Movimentos movimentos,
      Auditoria auditoria,
      Consultas consultas,
      Fila fila,
      JsonMapper json) {
    this.alunos = alunos;
    this.redator = redator;
    this.configuracoes = configuracoes;
    this.emitidos = emitidos;
    this.movimentos = movimentos;
    this.auditoria = auditoria;
    this.consultas = consultas;
    this.fila = fila;
    this.json = json;
  }

  @Transactional(readOnly = true)
  public List<DocumentoResumo> listar() {
    return emitidos.listar();
  }

  @Transactional(readOnly = true)
  public List<ParaEscolha> alunos() {
    return alunos.paraEscolha();
  }

  @Transactional(readOnly = true)
  public Opcoes opcoes(long alunoId) {
    ParaDocumento a = achar(alunoId);
    Identidade i = a.identidade();
    return new Opcoes(
        new ParaEscolha(i.id(), i.codigo(), i.nome(), a.ativo()),
        !redator.matriculas(a).isEmpty(),
        redator.temHistorico(a),
        redator.concluidos(alunoId).stream()
            .map(r -> new Concluido(Redator.chave(r), r.idioma(), r.livro(), r.nivel(), r.em()))
            .toList());
  }

  /** Não numera nem guarda. Mostra o CPF, e por isso conta como consulta ao aluno. */
  public Documento previa(Pedido p, UsuarioAtual quem) {
    conferirCorrecao(p, quem);
    ParaDocumento a = achar(p.alunoId());
    Conteudo c = redator.escrever(a, p);
    DaEscola e = daEscola(configuracoes.papel(Configuracoes.Uso.CERTIFICADOS));
    consultas.registrar(
        new Auditavel.Registro(
            "alunos",
            "aluno",
            p.alunoId().toString(),
            "alunos",
            p.alunoId(),
            "",
            "/alunos/" + p.alunoId()));
    return new Documento(
        null,
        null,
        Datas.hoje(),
        e.cidade,
        json.valueToTree(e.escola),
        json.valueToTree(e.assinatura),
        json.valueToTree(a.identidade()),
        json.valueToTree(c),
        quem.nome(),
        true);
  }

  public Documento emitir(Pedido p, UsuarioAtual quem) {
    conferirCorrecao(p, quem);
    // A fila evita o mesmo número duas vezes e um resultado reaberto no meio da emissão.
    fila.entrar();
    ParaDocumento a = achar(p.alunoId());
    LivroTerminado r =
        p.tipo() == Pedido.Tipo.CONCLUSAO ? redator.concluido(p.alunoId(), p.livro()) : null;
    Conteudo escrito = redator.escrever(a, p);
    List<CampoAuditado> corrigido = List.of();
    if (escrito instanceof Conteudo.Conclusao c) {
      if (c.horas() == null) throw new Falha(409, "documento_sem_horas");
      corrigido = Certificados.mudancas(redator.certificado(a, p), c);
    }
    ObjectNode conteudo = json.valueToTree(escrito);
    trocarLogo(conteudo, null);
    long id =
        emitidos.gravar(
            new Emitidos.Novo(
                p.tipo(),
                Datas.hoje(),
                p.alunoId(),
                r == null ? null : r.turmaId(),
                r == null ? null : r.ciclo(),
                r == null ? null : r.livro(),
                daEscola(configuracoes.papel(Configuracoes.Uso.CERTIFICADOS).semLogo()),
                a.identidade(),
                conteudo,
                quem.id(),
                quem.nome()));
    Emitido d = emitidos.achar(id).orElseThrow();
    movimentos.anotar(
        Movimentos.Ficha.ALUNO,
        p.alunoId(),
        "DOCUMENTO_" + p.tipo(),
        Map.of("numero", d.numero()),
        quem.nome());
    auditoria.registrar(Auditoria.Acao.CRIOU, registro(d), corrigido);
    return abrir(d);
  }

  public Documento ver(long id, UsuarioAtual quem) {
    Emitido d = emitidos.achar(id).orElseThrow(Falha::naoEncontrado);
    // Quem emitiu já deixou o rastro na emissão.
    if (d.emitidoPor() != quem.id()) consultas.registrar(registro(d));
    return abrir(d);
  }

  private static void conferirCorrecao(Pedido p, UsuarioAtual quem) {
    if (p.certificado() != null && !quem.pode("documentos:corrigir"))
      throw new Falha(403, "sem_permissao");
  }

  private ParaDocumento achar(long alunoId) {
    return alunos.paraDocumento(alunoId).orElseThrow(Falha::naoEncontrado);
  }

  private DaEscola daEscola(Papel papel) {
    Instituicao i = configuracoes.instituicao();
    return new DaEscola(
        i.endereco().cidade(), papel, new Assinatura(i.responsavel(), i.cargoResponsavel()));
  }

  private Documento abrir(Emitido d) {
    String logo = configuracoes.instituicao().logo();
    ObjectNode escola = (ObjectNode) d.papel().path("escola");
    escola.put("logo", logo);
    trocarLogo(d.conteudo(), logo);
    return new Documento(
        d.id(),
        d.numero(),
        d.data(),
        d.papel().path("cidade").asString(),
        escola,
        d.papel().path("assinatura"),
        d.aluno(),
        d.conteudo(),
        d.por(),
        d.valido());
  }

  /** No histórico, cada boletim leva o cabeçalho da escola. */
  private static void trocarLogo(ObjectNode conteudo, String logo) {
    for (JsonNode b : conteudo.path("boletins")) ((ObjectNode) b.path("escola")).put("logo", logo);
  }

  private static Auditavel.Registro registro(Emitido d) {
    return new Auditavel.Registro(
        "documentos",
        "documento",
        String.valueOf(d.id()),
        "alunos",
        d.alunoId(),
        d.numero(),
        "/documentos/" + d.id());
  }
}
