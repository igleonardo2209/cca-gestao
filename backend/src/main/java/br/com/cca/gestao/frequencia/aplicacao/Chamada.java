package br.com.cca.gestao.frequencia.aplicacao;

import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.auditoria.CampoAuditado;
import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.frequencia.aplicacao.Alcances.Dia;
import br.com.cca.gestao.frequencia.dominio.Aula;
import br.com.cca.gestao.frequencia.dominio.Correcao;
import br.com.cca.gestao.frequencia.dominio.Presenca;
import br.com.cca.gestao.frequencia.infra.AulaRepository;
import br.com.cca.gestao.frequencia.infra.CorrecaoRepository;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula.LivroEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Tudo o que se grava em uma aula. */
@Service
@Transactional
public class Chamada {
  private final AulaRepository aulas;
  private final CorrecaoRepository correcoes;
  private final Alcances alcances;
  private final LeituraDeAulas leitura;
  private final Reposicoes reposicoes;
  private final TurmasEmAula turmas;
  private final Movimentos movimentos;
  private final Auditoria auditoria;
  private final Fila fila;
  private final Avisos avisos;

  Chamada(
      AulaRepository aulas,
      CorrecaoRepository correcoes,
      Alcances alcances,
      LeituraDeAulas leitura,
      Reposicoes reposicoes,
      TurmasEmAula turmas,
      Movimentos movimentos,
      Auditoria auditoria,
      Fila fila,
      Avisos avisos) {
    this.avisos = avisos;
    this.aulas = aulas;
    this.correcoes = correcoes;
    this.alcances = alcances;
    this.leitura = leitura;
    this.reposicoes = reposicoes;
    this.turmas = turmas;
    this.movimentos = movimentos;
    this.auditoria = auditoria;
    this.fila = fila;
  }

  public LeituraDeAulas.AulaCompleta registrar(
      long turmaId,
      String data,
      Map<Long, Presenca> presencas,
      Aula.Conteudo escrito,
      UsuarioAtual quem) {
    Dia d = paraRegistrar(turmaId, data, quem);
    TurmaEmAula t = d.turma();
    if (d.data().isAfter(Datas.hoje())) throw new Falha(409, "aula_futura");
    if (d.aula().isPresent()) throw new Falha(409, "aula_registrada");
    List<Long> esperados = t.alunosEm(d.data());
    if (esperados.isEmpty()) throw new Falha(409, "turma_sem_alunos");
    // A turma pode ter mudado enquanto a tela estava aberta.
    if (!presencas.keySet().equals(new HashSet<>(esperados)))
      throw new Falha(409, "chamada_desatualizada");
    LivroEmAula livro = t.livroEm(d.data());
    aulas.saveAndFlush(
        new Aula(
            turmaId,
            livro.ciclo(),
            d.data(),
            presencas,
            conferir(livro, escrito, null),
            quem.nome()));
    return leitura.ver(turmaId, data, quem);
  }

  public LeituraDeAulas.AulaCompleta escrever(
      long turmaId, String data, Aula.Conteudo escrito, UsuarioAtual quem) {
    Dia d = paraRegistrar(turmaId, data, quem);
    Aula a = dada(d);
    Aula.Conteudo antes = a.escrito();
    Aula.Conteudo novo = conferir(d.turma().livroEm(d.data()), escrito, antes);
    // Trocar a unidade leva a tarefa de uma prova para outra: vale a trava das duas pontas.
    if (!a.entregas().isEmpty()
        && !java.util.Objects.equals(antes.tarefaUnidade(), novo.tarefaUnidade())) {
      travar(d.turma(), a, antes.tarefaUnidade(), quem);
      travar(d.turma(), a, novo.tarefaUnidade(), quem);
    }
    a.escrever(novo);
    aulas.flush();
    return leitura.montar(d, quem);
  }

  /** Não depende da chamada: o professor faz na ordem que preferir. */
  public LeituraDeAulas.AulaCompleta conferirTarefa(
      long turmaId,
      String data,
      LocalDate origem,
      Map<Long, Aula.Entrega> entregas,
      UsuarioAtual quem) {
    Dia d = paraRegistrar(turmaId, data, quem);
    if (d.data().isAfter(Datas.hoje())) throw new Falha(409, "aula_futura");
    // Outra aula pode ter entrado no meio enquanto a tela estava aberta.
    Aula a =
        leitura
            .comTarefaAntes(turmaId, d.data())
            .filter(x -> x.data().equals(origem))
            .orElseThrow(() -> new Falha(409, "tarefa_desatualizada"));
    travar(d.turma(), a, a.escrito().tarefaUnidade(), quem);
    Collection<Long> alunos = LeituraDeAulas.alunosDe(d);
    Falha.exigir(alunos.containsAll(entregas.keySet()));
    Map<Long, Aula.Entrega> antes = a.entregas();
    a.conferir(alunos, entregas);
    aulas.flush();
    for (long aluno : alunos)
      auditar(a, aluno, "entregas", texto(antes.get(aluno)), texto(entregas.get(aluno)));
    return leitura.montar(d, quem);
  }

  /** Só transforma falta em falta justificada, sem passar por aprovação. */
  public LeituraDeAulas.AulaCompleta justificar(
      long turmaId, String data, long alunoId, String texto, UsuarioAtual quem) {
    fila.entrar();
    Dia d = alcances.paraMudar(turmaId, data, quem);
    if (!alcances.justifica(d.turma(), quem)) throw new Falha(403, "sem_permissao");
    Aula a = dada(d);
    Presenca p = a.presencas().get(alunoId);
    Falha.exigir(p != null);
    if (p.situacao() != Presenca.Situacao.AUSENTE) throw new Falha(409, "falta_inexistente");
    if (pendente(a).stream()
        .flatMap(c -> c.mudancas().stream())
        .anyMatch(m -> m.alunoId() == alunoId)) throw new Falha(409, "correcao_pendente");
    marcar(a, alunoId, new Presenca(Presenca.Situacao.JUSTIFICADO, texto));
    aulas.flush();
    return leitura.montar(d, quem);
  }

  /** Quem aprova corrige na hora; o professor deixa um pedido. */
  public LeituraDeAulas.AulaCompleta corrigir(
      long turmaId, String data, Map<Long, Presenca> presencas, String motivo, UsuarioAtual quem) {
    fila.entrar();
    Dia d = alcances.paraMudar(turmaId, data, quem);
    boolean aprova = alcances.aprova(quem);
    if (!aprova && !alcances.registra(d.turma(), d.data(), quem))
      throw new Falha(403, "sem_permissao");
    Aula a = dada(d);
    if (!pendente(a).isEmpty()) throw new Falha(409, "correcao_pendente");
    List<Correcao.Mudanca> mudancas = new ArrayList<>();
    presencas.forEach((aluno, nova) -> {
      Presenca atual = a.presencas().get(aluno);
      Falha.exigir(atual != null);
      if (!atual.equals(nova))
        mudancas.add(
            new Correcao.Mudanca(aluno, atual.situacao(), nova.situacao(), nova.justificativa()));
    });
    if (mudancas.isEmpty()) throw new Falha(409, "correcao_vazia");
    Correcao c = new Correcao(a, mudancas, motivo.strip(), quem.colaboradorId(), quem.nome());
    if (aprova) {
      aplicar(c);
      c.decidir(true, quem.nome());
    }
    correcoes.saveAndFlush(c);
    if (!aprova)
      avisos.aQuemPode(
          "chamada:aprovar",
          new Aviso(
              Aviso.Tipo.APROVACAO,
              "CORRECAO_PEDIDA",
              Map.of("nome", quem.nome(), "turma", d.turma().nome(), "data", data),
              rota(a),
              chave(c)),
          quem);
    return leitura.montar(d, quem);
  }

  public void decidir(long id, boolean aprovar, UsuarioAtual quem) {
    fila.entrar();
    Correcao c = correcoes.findById(id).orElseThrow(Falha::naoEncontrado);
    if (c.situacao() != Correcao.Situacao.PENDENTE) throw new Falha(409, "correcao_decidida");
    if (aprovar) aplicar(c);
    c.decidir(aprovar, quem.nome());
    correcoes.flush();
    avisos.darBaixa(chave(c));
    Aula a = c.aula();
    avisos.aEquipe(
        List.of(c.porId()),
        new Aviso(
            Aviso.Tipo.REGISTRO,
            aprovar ? "CORRECAO_APROVADA" : "CORRECAO_RECUSADA",
            Map.of("turma", turmas.nome(a.turmaId()), "data", a.data().toString()),
            rota(a)),
        quem);
  }

  /** Para a aula lançada no dia errado. Fica no histórico da turma. */
  public LeituraDeAulas.AulaCompleta excluir(long turmaId, String data, UsuarioAtual quem) {
    fila.entrar();
    Dia d = alcances.paraMudar(turmaId, data, quem);
    Aula a = dada(d);
    if (!a.entregas().isEmpty()) travar(d.turma(), a, a.escrito().tarefaUnidade(), quem);
    reposicoes.soltar(turmaId, d.data(), a.presencas().keySet());
    List<Correcao> pedidos = correcoes.findByAulaIdOrderByIdDesc(a.id());
    pedidos.forEach(c -> avisos.retirar(chave(c)));
    correcoes.deleteAll(pedidos);
    correcoes.flush();
    aulas.delete(a);
    aulas.flush();
    movimentos.anotar(
        Movimentos.Ficha.TURMA, turmaId, "AULA_EXCLUIDA", Map.of("data", data), quem.nome());
    return leitura.montar(new Dia(d.turma(), d.data(), java.util.Optional.empty()), quem);
  }

  private static String chave(Correcao c) {
    return "correcao:" + c.id();
  }

  private static String rota(Aula a) {
    return "/frequencia/" + a.turmaId() + "/" + a.data();
  }

  private Dia paraRegistrar(long turmaId, String data, UsuarioAtual quem) {
    fila.entrar();
    Dia d = alcances.paraMudar(turmaId, data, quem);
    if (!alcances.registra(d.turma(), d.data(), quem)) throw new Falha(403, "sem_permissao");
    return d;
  }

  private static Aula dada(Dia d) {
    return d.aula().orElseThrow(Falha::naoEncontrado);
  }

  private List<Correcao> pendente(Aula a) {
    return correcoes.findByAulaIdAndSituacao(a.id(), Correcao.Situacao.PENDENTE).stream().toList();
  }

  private void aplicar(Correcao c) {
    Aula a = c.aula();
    reposicoes.soltar(
        a.turmaId(),
        a.data(),
        c.mudancas().stream()
            .filter(m -> m.para() != Presenca.Situacao.JUSTIFICADO)
            .map(Correcao.Mudanca::alunoId)
            .toList());
    for (var m : c.mudancas()) marcar(a, m.alunoId(), new Presenca(m.para(), m.justificativa()));
  }

  private void marcar(Aula a, long alunoId, Presenca nova) {
    Presenca antes = a.presencas().get(alunoId);
    a.marcar(alunoId, nova);
    auditar(a, alunoId, "presencas", texto(antes.situacao()), texto(nova.situacao()));
  }

  private void auditar(Aula a, long alunoId, String campo, String de, String para) {
    if (!java.util.Objects.equals(de, para))
      auditoria.registrar(
          Auditoria.Acao.ALTEROU,
          a.registroDe(alunoId),
          List.of(new CampoAuditado(campo, de, para, null)));
  }

  private static String texto(Enum<?> v) {
    return v == null ? "" : v.name();
  }

  private void travar(TurmaEmAula t, Aula a, Integer unidade, UsuarioAtual quem) {
    if (leitura.tarefaFechada(t, a.ciclo(), unidade, quem))
      throw new Falha(409, "tarefa_livro_fechado");
  }

  /**
   * @param antes o que a aula já tinha: tarefa de antes da escolha de unidade pode continuar sem
   *     ela
   */
  private static Aula.Conteudo conferir(LivroEmAula livro, Aula.Conteudo e, Aula.Conteudo antes) {
    Falha.exigir(e.paginas() == null || e.paginas().ate(livro.paginas()));
    Falha.exigir(e.tarefaPaginas() == null || e.tarefaPaginas().ate((Integer) null));
    String tarefa = e.tarefa().strip();
    Integer unidade = null;
    if ((!tarefa.isEmpty() || e.tarefaPaginas() != null) && livro.unidades() != null) {
      unidade = e.tarefaUnidade();
      boolean jaEraSem = antes != null && antes.temTarefa() && antes.tarefaUnidade() == null;
      Falha.exigir(unidade == null ? jaEraSem : unidade >= 1 && unidade <= livro.unidades());
    }
    return new Aula.Conteudo(
        e.conteudo().strip(),
        e.atividades().strip(),
        e.observacao().strip(),
        e.paginas(),
        tarefa,
        e.tarefaPaginas(),
        unidade);
  }

  /** Lista da tela por aluno; o mesmo aluno duas vezes é erro. */
  public static <T> Map<Long, T> semRepetir(List<Map.Entry<Long, T>> l) {
    Map<Long, T> m = new HashMap<>();
    l.forEach(x -> Falha.exigir(m.put(x.getKey(), x.getValue()) == null));
    return m;
  }
}
