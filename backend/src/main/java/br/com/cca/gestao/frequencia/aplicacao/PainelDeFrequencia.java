package br.com.cca.gestao.frequencia.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.alunos.aplicacao.FrequenciaDosAlunos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Horario;
import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import br.com.cca.gestao.frequencia.infra.Contagens;
import br.com.cca.gestao.frequencia.infra.Contagens.Conta;
import br.com.cca.gestao.frequencia.infra.Contagens.DaTurma;
import br.com.cca.gestao.frequencia.infra.Contagens.NoIdioma;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Presenças somadas por aluno e por turma. */
@Service
@Transactional(readOnly = true)
public class PainelDeFrequencia implements FrequenciaDosAlunos {
  public record DoAluno(
      long id,
      String codigo,
      String nome,
      long turmaId,
      String turma,
      String idioma,
      @JsonUnwrapped Totais totais) {}

  public record DaTurmaVista(
      long id,
      String nome,
      String emoji,
      String codigo,
      String idioma,
      String livro,
      String nivel,
      String professor,
      LeituraDeTurmas.Substituto substituto,
      List<Horario> horarios,
      long aulas,
      long emAlerta,
      @JsonUnwrapped Totais totais) {}

  /**
   * @param limite percentual abaixo do qual o aluno entra em alerta
   */
  public record Painel(int limite, List<DaTurmaVista> turmas, List<DoAluno> alunos) {}

  private final Contagens contagens;
  private final LeituraDeTurmas leitura;
  private final TurmasEmAula turmas;
  private final CadastroDeAlunos alunos;
  private final Configuracoes configuracoes;

  PainelDeFrequencia(
      Contagens contagens,
      LeituraDeTurmas leitura,
      TurmasEmAula turmas,
      CadastroDeAlunos alunos,
      Configuracoes configuracoes) {
    this.contagens = contagens;
    this.leitura = leitura;
    this.turmas = turmas;
    this.alunos = alunos;
    this.configuracoes = configuracoes;
  }

  /** Sem período, o ano corrente. Com só uma ponta informada, a outra fica aberta. */
  public Painel ver(LocalDate inicio, LocalDate fim, UsuarioAtual quem) {
    int ano = Datas.hoje().getYear();
    LocalDate de = inicio != null ? inicio : LocalDate.of(fim == null ? ano : 1900, 1, 1);
    LocalDate ate = fim != null ? fim : LocalDate.of(inicio == null ? ano : 2199, 12, 31);
    int limite = configuracoes.regras().alertaFrequencia();
    Map<Long, DaTurma> porTurma = contagens.porTurma(de, ate);
    Map<Long, TurmaEmAula> dados = new HashMap<>();
    turmas.visiveis("frequencia:ver", quem).forEach(t -> dados.put(t.id(), t));
    List<LeituraDeTurmas.Resumo> ativas =
        leitura.listar("frequencia:ver", quem).stream()
            .filter(t -> dados.get(t.id()).ativa())
            .toList();
    List<Long> ids = ativas.stream().flatMap(t -> t.alunoIds().stream()).distinct().toList();
    Map<Long, AlunoResumo> pessoas = alunos.achar(ids);
    Map<NoIdioma, Conta> porAluno = contagens.porAluno(de, ate, ids);
    List<DoAluno> lista = new ArrayList<>();
    for (var t : ativas)
      for (long id : t.alunoIds()) {
        AlunoResumo a = pessoas.get(id);
        Conta c = porAluno.getOrDefault(new NoIdioma(id, dados.get(t.id()).idiomaId()), Conta.ZERO);
        lista.add(
            new DoAluno(
                id, a.codigo(), a.nome(), t.id(), t.nome(), t.idioma(), Totais.de(c, limite)));
      }
    return new Painel(
        limite,
        ativas.stream()
            .map(t -> {
              DaTurma d = porTurma.getOrDefault(t.id(), new DaTurma(0, Conta.ZERO));
              return new DaTurmaVista(
                  t.id(),
                  t.nome(),
                  t.emoji(),
                  t.codigo(),
                  t.idioma(),
                  t.livro(),
                  t.nivel(),
                  t.professor(),
                  t.substituto(),
                  t.horarios(),
                  d.aulas(),
                  lista.stream().filter(a -> a.turmaId() == t.id() && a.totais().alerta()).count(),
                  Totais.de(d.conta(), limite));
            })
            .toList(),
        lista);
  }

  @Override
  public Map<Long, List<FrequenciaIdioma>> de(Collection<Long> ids) {
    UsuarioAtual quem = UsuarioAtual.buscar().orElse(null);
    if (quem == null || !quem.pode("frequencia:ver")) return Map.of();
    LocalDate de = LocalDate.of(Datas.hoje().getYear(), 1, 1);
    int limite = configuracoes.regras().alertaFrequencia();
    Map<NoIdioma, Conta> contas = contagens.porAluno(de, de.plusYears(1).minusDays(1), ids);
    Map<Long, Map<Long, FrequenciaIdioma>> r = new HashMap<>();
    for (TurmaEmAula t : turmas.visiveis("frequencia:ver", quem))
      for (var p : t.passagens())
        if (ids.contains(p.alunoId()) && (p.fim() == null || !p.fim().isBefore(de))) {
          Totais x =
              Totais.de(
                  contas.getOrDefault(new NoIdioma(p.alunoId(), t.idiomaId()), Conta.ZERO), limite);
          r.computeIfAbsent(p.alunoId(), k -> new java.util.LinkedHashMap<>())
              .put(
                  t.idiomaId(),
                  new FrequenciaIdioma(
                      t.idioma(),
                      x.presencas(),
                      x.faltas(),
                      x.justificadas(),
                      x.percentual(),
                      x.alerta()));
        }
    Map<Long, List<FrequenciaIdioma>> m = new HashMap<>();
    r.forEach((id, l) -> m.put(id, List.copyOf(l.values())));
    return m;
  }
}
