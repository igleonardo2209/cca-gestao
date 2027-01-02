package br.com.cca.gestao.alunos.aplicacao;

import br.com.cca.gestao.alunos.dominio.Aluno;
import br.com.cca.gestao.alunos.infra.AlunoRepository;
import br.com.cca.gestao.alunos.infra.AutorizacoesDeImagem;
import br.com.cca.gestao.alunos.infra.AutorizacoesDeImagem.Autorizacao;
import br.com.cca.gestao.arquivos.aplicacao.Fotos;
import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.auditoria.CampoAuditado;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Foto do aluno e a autorização de uso de imagem. */
@Service
@Transactional
public class ImagemDosAlunos {
  private static final int MAIORIDADE = 18;

  /**
   * @param revogadaEm {@code null} enquanto vale
   */
  public record Vista(String por, LocalDate data, String registradoPor, Instant revogadaEm) {}

  public record DoAluno(Vista imagem) {}

  private final Alunos alunos;
  private final AlunoRepository cadastro;
  private final AutorizacoesDeImagem autorizacoes;
  private final Fotos fotos;
  private final Movimentos movimentos;
  private final Auditoria auditoria;

  ImagemDosAlunos(
      Alunos alunos,
      AlunoRepository cadastro,
      AutorizacoesDeImagem autorizacoes,
      Fotos fotos,
      Movimentos movimentos,
      Auditoria auditoria) {
    this.alunos = alunos;
    this.cadastro = cadastro;
    this.autorizacoes = autorizacoes;
    this.fotos = fotos;
    this.movimentos = movimentos;
    this.auditoria = auditoria;
  }

  @Transactional(readOnly = true)
  public byte[] foto(long id, UsuarioAtual quem) {
    alunos.visivel(id, quem);
    return fotos.ler(Fotos.Dono.ALUNO, id);
  }

  /** Quem retirou a autorização não volta a ter foto sem uma nova. */
  public Fotos.Versao trocarFoto(long id, String imagem, UsuarioAtual quem) {
    Aluno a = travar(id, quem);
    if (ultima(id).filter(x -> x.revogadaEm() != null).isPresent())
      throw new Falha(409, "imagem_revogada");
    Fotos.Versao v = fotos.gravar(Fotos.Dono.ALUNO, a.registro(), imagem);
    anotar(id, "FOTO", quem);
    return v;
  }

  public Fotos.Versao removerFoto(long id, UsuarioAtual quem) {
    Aluno a = travar(id, quem);
    if (!fotos.apagar(Fotos.Dono.ALUNO, a.registro())) throw Falha.naoEncontrado();
    anotar(id, "FOTO_REMOVIDA", quem);
    return new Fotos.Versao(0);
  }

  /**
   * @param responsavelId {@code null} quando é o próprio aluno, já maior de idade
   */
  public DoAluno autorizar(long id, Long responsavelId, LocalDate data, UsuarioAtual quem) {
    Aluno a = travar(id, quem);
    if (valida(id).isPresent()) throw new Falha(409, "imagem_autorizada");
    Falha.exigir(!data.isAfter(Datas.hoje()));
    if (responsavelId == null) {
      if (a.dados().nascimento().plusYears(MAIORIDADE).isAfter(Datas.hoje()))
        throw new Falha(409, "imagem_menor");
    } else
      Falha.exigir(
          a.dados().responsaveis().stream().anyMatch(v -> v.responsavelId() == responsavelId));
    long nova = autorizacoes.registrar(id, responsavelId, data, quem.nome());
    auditoria.registrar(
        Auditoria.Acao.CRIOU,
        registro(a, nova),
        List.of(new CampoAuditado("data", null, data.toString(), null)));
    anotar(id, "IMAGEM_AUTORIZADA", quem);
    return doAluno(id);
  }

  /** A foto sai na mesma hora. */
  public DoAluno retirar(long id, UsuarioAtual quem) {
    Aluno a = travar(id, quem);
    Autorizacao v = valida(id).orElseThrow(Falha::naoEncontrado);
    autorizacoes.retirar(v.id(), quem.nome());
    fotos.apagar(Fotos.Dono.ALUNO, a.registro());
    auditoria.registrar(
        Auditoria.Acao.ALTEROU,
        registro(a, v.id()),
        List.of(new CampoAuditado("revogadaEm", null, Datas.hoje().toString(), null)));
    anotar(id, "IMAGEM_REVOGADA", quem);
    return doAluno(id);
  }

  private DoAluno doAluno(long id) {
    return new DoAluno(vistas(autorizacoes, List.of(id)).get(id));
  }

  static Map<Long, Vista> vistas(AutorizacoesDeImagem autorizacoes, Collection<Long> ids) {
    return autorizacoes.ultimas(ids).values().stream()
        .collect(
            Collectors.toMap(
                Autorizacao::alunoId,
                x -> new Vista(x.por(), x.data(), x.registradoPor(), x.revogadaEm())));
  }

  /** As que podem aparecer em público: só com a autorização valendo. Sem foto, fica de fora. */
  @Transactional(readOnly = true)
  public Map<Long, Long> fotosAutorizadas(Collection<Long> ids) {
    return fotos.versoes(
        Fotos.Dono.ALUNO,
        autorizacoes.ultimas(ids).values().stream()
            .filter(x -> x.revogadaEm() == null)
            .map(Autorizacao::alunoId)
            .toList());
  }

  private Optional<Autorizacao> ultima(long id) {
    return Optional.ofNullable(autorizacoes.ultimas(List.of(id)).get(id));
  }

  private Optional<Autorizacao> valida(long id) {
    return ultima(id).filter(x -> x.revogadaEm() == null);
  }

  private Aluno travar(long id, UsuarioAtual quem) {
    alunos.visivel(id, quem);
    Aluno a = cadastro.travar(id).orElseThrow(Falha::naoEncontrado);
    if (a.anonimizado()) throw new Falha(409, "anonimizado");
    return a;
  }

  private void anotar(long id, String tipo, UsuarioAtual quem) {
    movimentos.anotar(Movimentos.Ficha.ALUNO, id, tipo, Map.of(), quem.nome());
  }

  private static Auditavel.Registro registro(Aluno a, long id) {
    var r = a.registro();
    return new Auditavel.Registro(
        "fotos", "autorizacao", "" + id, r.pessoaTipo(), r.pessoaId(), "", r.rota());
  }
}
