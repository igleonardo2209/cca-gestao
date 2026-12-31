package br.com.cca.gestao.turmas.aplicacao;

import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.AvaliacaoResumo;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo.LivroResumo;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.turmas.dominio.Substituicao;
import br.com.cca.gestao.turmas.dominio.Turma;
import br.com.cca.gestao.turmas.dominio.Vinculo;
import br.com.cca.gestao.turmas.infra.SubstituicaoRepository;
import br.com.cca.gestao.turmas.infra.TurmaRepository;
import br.com.cca.gestao.turmas.infra.VinculoRepository;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Porta das turmas para as aulas. */
@Service
@Transactional(readOnly = true)
public class TurmasEmAula {
  private final TurmaRepository turmas;
  private final VinculoRepository vinculos;
  private final SubstituicaoRepository substituicoes;
  private final LeituraDeTurmas leitura;
  private final Catalogo catalogo;

  TurmasEmAula(
      TurmaRepository turmas,
      VinculoRepository vinculos,
      SubstituicaoRepository substituicoes,
      LeituraDeTurmas leitura,
      Catalogo catalogo) {
    this.turmas = turmas;
    this.vinculos = vinculos;
    this.substituicoes = substituicoes;
    this.leitura = leitura;
    this.catalogo = catalogo;
  }

  public List<TurmaEmAula> todas() {
    return montar(turmas.findAllByOrderById(), vinculos.findAll(), substituicoes.findAll());
  }

  public String nome(long id) {
    return turmas.findById(id).orElseThrow().nome();
  }

  public Map<Long, String> nomes(Collection<Long> ids) {
    return turmas.findAllById(ids).stream().collect(Collectors.toMap(Turma::id, Turma::nome));
  }

  /** As que a pessoa alcança com a permissão. */
  public List<TurmaEmAula> visiveis(String permissao, UsuarioAtual quem) {
    return montar(
        turmas.findAllByOrderById().stream().filter(leitura.alcance(permissao, quem)).toList(),
        vinculos.findAll(),
        substituicoes.findAll());
  }

  public Optional<TurmaEmAula> visivel(long id, String permissao, UsuarioAtual quem) {
    return turmas
        .findById(id)
        .filter(leitura.alcance(permissao, quem))
        .map(t ->
            montar(
                    List.of(t),
                    vinculos.findByTurmaIdOrderById(id),
                    substituicoes.findByTurmaIdOrderByInicioDescIdDesc(id))
                .getFirst());
  }

  private List<TurmaEmAula> montar(
      List<Turma> l, List<Vinculo> passagens, List<Substituicao> trocas) {
    Map<Long, LivroResumo> livros = catalogo.livros();
    Map<Long, AvaliacaoResumo> avaliacoes =
        catalogo.avaliacoes(
            l.stream()
                .flatMap(t -> IntStream.rangeClosed(1, t.numeroDoCiclo()).mapToObj(t::ciclo))
                .map(Turma.Ciclo::esquemaId)
                .filter(Objects::nonNull)
                .distinct()
                .toList());
    Map<Long, List<Vinculo>> dentro =
        passagens.stream().collect(Collectors.groupingBy(Vinculo::turmaId));
    Map<Long, List<Substituicao>> substitutos =
        trocas.stream().collect(Collectors.groupingBy(Substituicao::turmaId));
    return l.stream()
        .map(t ->
            new TurmaEmAula(
                t.id(),
                t.nome(),
                t.dados().emoji(),
                t.idiomaId(),
                livros.get(t.atual().livroId()).idioma(),
                t.dados().ano(),
                t.ativa(),
                t.horarios(),
                t.atual().professorId(),
                t.metaPaginas(),
                IntStream.rangeClosed(1, t.numeroDoCiclo())
                    .mapToObj(n -> livro(n, t.ciclo(n), livros, avaliacoes))
                    .toList(),
                dentro.getOrDefault(t.id(), List.of()).stream()
                    .map(v -> new TurmaEmAula.Passagem(v.alunoId(), v.inicio(), v.fim()))
                    .toList(),
                substitutos.getOrDefault(t.id(), List.of()).stream()
                    .map(s ->
                        new TurmaEmAula.Substituto(
                            s.substitutoId(), s.titularId(), s.inicio(), s.fim()))
                    .toList()))
        .toList();
  }

  private static TurmaEmAula.LivroEmAula livro(
      int numero,
      Turma.Ciclo c,
      Map<Long, LivroResumo> livros,
      Map<Long, AvaliacaoResumo> avaliacoes) {
    LivroResumo livro = livros.get(c.livroId());
    AvaliacaoResumo a = c.esquemaId() == null ? null : avaliacoes.get(c.esquemaId());
    return new TurmaEmAula.LivroEmAula(
        numero,
        livro.id(),
        livro.nome(),
        c.professorId(),
        livro.paginas(),
        a == null ? null : a.unidades(),
        a != null && a.contaTarefas(),
        c.inicio(),
        c.fim());
  }
}
