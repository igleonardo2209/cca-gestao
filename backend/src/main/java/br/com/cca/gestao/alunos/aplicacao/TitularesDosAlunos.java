package br.com.cca.gestao.alunos.aplicacao;

import br.com.cca.gestao.alunos.dominio.Aluno;
import br.com.cca.gestao.alunos.dominio.Responsavel;
import br.com.cca.gestao.alunos.infra.AlunoRepository;
import br.com.cca.gestao.alunos.infra.ResponsavelRepository;
import br.com.cca.gestao.alunos.infra.TitularesNoBanco;
import br.com.cca.gestao.arquivos.aplicacao.Fotos;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.privacidade.Anonimizacao;
import br.com.cca.gestao.compartilhado.privacidade.DadosPessoais;
import br.com.cca.gestao.compartilhado.privacidade.Secao;
import br.com.cca.gestao.compartilhado.privacidade.Secoes;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Alunos e responsáveis como donos dos próprios dados. */
@Service
@Transactional(readOnly = true)
public class TitularesDosAlunos implements DadosPessoais {
  /**
   * @param desde última movimentação da ficha
   */
  public record Parado(long id, String codigo, String nome, LocalDate desde) {}

  public record Basico(long id, String codigo, String nome) {}

  private final AlunoRepository alunos;
  private final ResponsavelRepository responsaveis;
  private final TitularesNoBanco titulares;
  private final Fotos fotos;
  private final Movimentos movimentos;
  private final Auditoria auditoria;
  private final Secoes secoes;

  TitularesDosAlunos(
      AlunoRepository alunos,
      ResponsavelRepository responsaveis,
      TitularesNoBanco titulares,
      Fotos fotos,
      Movimentos movimentos,
      Auditoria auditoria,
      Secoes secoes) {
    this.alunos = alunos;
    this.responsaveis = responsaveis;
    this.titulares = titulares;
    this.fotos = fotos;
    this.movimentos = movimentos;
    this.auditoria = auditoria;
    this.secoes = secoes;
  }

  public List<Titular> todos() {
    return titulares.todos();
  }

  public Optional<Titular> achar(Titular.Tipo tipo, long id) {
    return titulares.achar(tipo, id).stream().findFirst();
  }

  public List<Parado> paradosAntesDe(LocalDate limite) {
    return titulares.paradosAntesDe(limite);
  }

  public List<Basico> comFotoSemAutorizacao() {
    return titulares.comFotoSemAutorizacao();
  }

  @Override
  public List<Secao> exportar(Titular.Tipo tipo, long id) {
    return switch (tipo) {
      case alunos -> doAluno(alunos.findById(id).orElseThrow());
      case responsaveis -> doResponsavel(responsaveis.findById(id).orElseThrow());
      case equipe -> List.of();
    };
  }

  private List<Secao> doAluno(Aluno a) {
    Aluno.Dados d = a.dados();
    return List.of(
        cadastro(
            "codigo nome cpf nascimento genero telefone email endereco entrada situacao observacao",
            a.codigo(),
            d.nome(),
            d.cpf(),
            d.nascimento(),
            d.genero(),
            d.telefone(),
            d.email(),
            d.endereco().emLinha(),
            d.entrada(),
            a.situacao().name(),
            d.observacao()),
        secoes.ler(
            "responsaveis",
            "nome telefone email",
            """
            SELECT r.nome, r.telefone, r.email FROM aluno_responsavel v
            JOIN responsavel r ON r.id = v.responsavel_id WHERE v.aluno_id = :id ORDER BY v.ordem
            """,
            a.id()),
        secoes.ler(
            "nivelamentos",
            "data idioma nivel resultado observacao",
            """
            SELECT n.data, i.nome, n.nivel, n.resultado, n.observacao FROM nivelamento n
            JOIN idioma i ON i.id = n.idioma_id WHERE n.aluno_id = :id ORDER BY n.ordem
            """,
            a.id()),
        secoes.ler(
            "anotacoes",
            "data texto",
            """
            SELECT (em AT TIME ZONE 'America/Sao_Paulo')::date, texto FROM anotacao
            WHERE aluno_id = :id ORDER BY id
            """,
            a.id()),
        secoes.ler(
            "imagem",
            "data revogadaEm",
            """
            SELECT data, (revogada_em AT TIME ZONE 'America/Sao_Paulo')::date
            FROM autorizacao_imagem WHERE aluno_id = :id ORDER BY id
            """,
            a.id()));
  }

  private List<Secao> doResponsavel(Responsavel r) {
    return List.of(
        cadastro(
            "nome telefone email endereco",
            r.nome(),
            r.telefone(),
            r.email(),
            r.endereco().emLinha()),
        secoes.ler(
            "alunos",
            "codigo nome",
            """
            SELECT a.codigo, a.nome FROM aluno_responsavel v JOIN aluno a ON a.id = v.aluno_id
            WHERE v.responsavel_id = :id ORDER BY a.id
            """,
            r.id()));
  }

  private static Secao cadastro(String colunas, Object... valores) {
    return new Secao("cadastro", List.of(colunas.split(" ")), List.of(Arrays.asList(valores)));
  }

  /**
   * Limpa o cadastro. Quem só era responsável pelo aluno vai junto. Os outros módulos usam o
   * resultado para limpar o que é deles.
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public Anonimizacao anonimizar(Titular.Tipo tipo, long id) {
    Titular t = achar(tipo, id).orElseThrow(Falha::naoEncontrado);
    if (t.anonimizado()) throw new Falha(409, "anonimizado");
    if (!t.anonimizavel()) throw new Falha(409, "titular_ativo");
    Set<String> nomes = new HashSet<>();
    if (tipo == Titular.Tipo.responsaveis) {
      limpar(List.of(id), nomes);
      return new Anonimizacao(null, Set.of(id), nomes);
    }
    Aluno a = alunos.travar(id).orElseThrow();
    Set<Long> sos =
        a.dados().responsaveis().stream()
            .map(Aluno.Vinculo::responsavelId)
            .filter(r ->
                alunos.doResponsavel(r).stream().allMatch(x -> x.id() == id || x.anonimizado()))
            .collect(Collectors.toSet());
    nomes.add(a.nome());
    nomes.addAll(auditoria.nomes(tipo.name(), id));
    fotos.apagar(Fotos.Dono.ALUNO, a.registro());
    a.anonimizar(Anonimizacao.ANONIMO);
    alunos.flush();
    limpar(sos, nomes);
    titulares.apagarDoAluno(id);
    movimentos.esquecerAluno(id);
    return new Anonimizacao(id, sos, nomes);
  }

  private void limpar(Collection<Long> ids, Set<String> nomes) {
    for (Responsavel r : responsaveis.findAllById(ids)) {
      if (r.anonimizado()) continue;
      nomes.add(r.nome());
      nomes.addAll(auditoria.nomes(Titular.Tipo.responsaveis.name(), r.id()));
      r.anonimizar(Anonimizacao.ANONIMO);
    }
    responsaveis.flush();
  }
}
