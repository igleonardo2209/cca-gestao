package br.com.cca.gestao.turmas.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos;
import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.AlunoResumo;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.auditoria.CampoAuditado;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.historico.Movimentos.Ficha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.turmas.dominio.Turma;
import br.com.cca.gestao.turmas.dominio.Vinculo;
import br.com.cca.gestao.turmas.infra.TurmaRepository;
import br.com.cca.gestao.turmas.infra.VinculoRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Entrada, transferência e saída de alunos. A passagem anterior nunca é apagada. */
@Service
@Transactional
public class AlunosNaTurma {
  private final TurmaRepository turmas;
  private final VinculoRepository vinculos;
  private final Turmas cadastro;
  private final LeituraDeTurmas leitura;
  private final Conflitos conflitos;
  private final CadastroDeAlunos alunos;
  private final Movimentos movimentos;
  private final Auditoria auditoria;
  private final Fila fila;
  private final ProvasComecadas provas;

  AlunosNaTurma(
      TurmaRepository turmas,
      VinculoRepository vinculos,
      Turmas cadastro,
      LeituraDeTurmas leitura,
      Conflitos conflitos,
      CadastroDeAlunos alunos,
      Movimentos movimentos,
      Auditoria auditoria,
      Fila fila,
      ProvasComecadas provas) {
    this.provas = provas;
    this.auditoria = auditoria;
    this.turmas = turmas;
    this.vinculos = vinculos;
    this.cadastro = cadastro;
    this.leitura = leitura;
    this.conflitos = conflitos;
    this.alunos = alunos;
    this.movimentos = movimentos;
    this.fila = fila;
  }

  @Transactional(readOnly = true)
  public List<AlunoResumo> candidatos(long turmaId, UsuarioAtual quem) {
    return candidatos(leitura.visivel(turmaId, quem));
  }

  /** Quem pode entrar: aluno ativo, no mesmo livro e sem turma naquele idioma. */
  private List<AlunoResumo> candidatos(Turma t) {
    Set<Long> ocupados =
        vinculos.findByFimIsNullOrderById().stream()
            .filter(v -> v.idiomaId() == t.idiomaId())
            .map(Vinculo::alunoId)
            .collect(Collectors.toSet());
    return alunos.cursando(t.atual().livroId()).stream()
        .filter(a -> !ocupados.contains(a.id()))
        .toList();
  }

  public LeituraDeTurmas.Completa entrar(
      long turmaId, long alunoId, boolean autorizar, UsuarioAtual quem) {
    fila.entrar();
    Turma t = cadastro.paraMudar(turmaId, quem);
    AlunoResumo a =
        candidatos(t).stream()
            .filter(x -> x.id() == alunoId)
            .findFirst()
            .orElseThrow(() -> new Falha(409, "aluno_incompativel"));
    receber(t, a, Set.of(turmaId), autorizar, quem);
    // Quem chega com o livro em andamento não precisa das notas das unidades que não fez.
    int desde = provas.atual(turmaId, t.numeroDoCiclo(), leitura.provas(t));
    vinculos.saveAndFlush(new Vinculo(t, alunoId, Datas.hoje(), desde));
    anotar(Ficha.TURMA, turmaId, "ALUNO_ENTROU", Map.of("aluno", a.nome()), quem);
    anotar(Ficha.ALUNO, alunoId, "TURMA_ENTRADA", Map.of("turma", t.nome()), quem);
    return leitura.montar(t);
  }

  public LeituraDeTurmas.Completa transferir(
      long origemId, long alunoId, long destinoId, boolean autorizar, UsuarioAtual quem) {
    fila.entrar();
    Turma origem = cadastro.paraMudar(origemId, quem);
    Turma destino =
        turmas
            .findById(destinoId)
            .filter(t -> t.ativa() && t != origem)
            .orElseThrow(Falha::naoEncontrado);
    Vinculo v = ativo(origemId, alunoId);
    if (destino.atual().livroId() != origem.atual().livroId())
      throw new Falha(409, "aluno_incompativel");
    AlunoResumo a = alunos.achar(List.of(alunoId)).get(alunoId);
    receber(destino, a, Set.of(origemId, destinoId), autorizar, quem);
    v.sair(Datas.hoje(), Vinculo.Saida.TRANSFERENCIA);
    // Antes da entrada: o banco só aceita uma turma por idioma de cada vez.
    vinculos.flush();
    int provas = Math.max(1, leitura.provas(destino).size());
    vinculos.saveAndFlush(new Vinculo(destino, alunoId, Datas.hoje(), Math.min(v.desde(), provas)));
    anotar(Ficha.TURMA, origemId, "ALUNO_SAIU", Map.of("aluno", a.nome()), quem);
    anotar(Ficha.TURMA, destinoId, "ALUNO_ENTROU", Map.of("aluno", a.nome()), quem);
    anotar(
        Ficha.ALUNO,
        alunoId,
        "TRANSFERENCIA",
        Map.of("de", origem.nome(), "para", destino.nome()),
        quem);
    return leitura.montar(origem);
  }

  private void receber(
      Turma t, AlunoResumo a, Set<Long> foraEstas, boolean autorizar, UsuarioAtual quem) {
    List<Conflito> l = new ArrayList<>();
    long dentro = vinculos.findByTurmaIdOrderById(t.id()).stream().filter(Vinculo::ativo).count();
    if (dentro >= t.capacidade()) l.add(Conflitos.lotada(t.nome(), t.capacidade()));
    l.addAll(conflitos.doAluno(a.id(), a.nome(), t.horarios(), foraEstas));
    Conflitos.resolver(l, autorizar, quem);
    conflitos.registrar(l, t.id(), quem);
  }

  public LeituraDeTurmas.Completa retirar(long turmaId, long alunoId, UsuarioAtual quem) {
    fila.entrar();
    Turma t = cadastro.paraMudar(turmaId, quem);
    sair(List.of(ativo(turmaId, alunoId)), Vinculo.Saida.RETIRADA, quem);
    return leitura.montar(t);
  }

  /** Quem chama já está na {@link Fila}. */
  void sair(List<Vinculo> saem, Vinculo.Saida motivo, UsuarioAtual quem) {
    Map<Long, AlunoResumo> pessoas = alunos.achar(saem.stream().map(Vinculo::alunoId).toList());
    for (Vinculo v : saem) {
      Turma t = turmas.findById(v.turmaId()).orElseThrow();
      v.sair(Datas.hoje(), motivo);
      String nome = pessoas.get(v.alunoId()).nome();
      anotar(Ficha.TURMA, t.id(), "ALUNO_SAIU", Map.of("aluno", nome), quem);
      anotar(Ficha.ALUNO, v.alunoId(), "TURMA_SAIDA", Map.of("turma", t.nome()), quem);
    }
    vinculos.flush();
  }

  /** Desde que unidades as notas do aluno são obrigatórias. */
  public LeituraDeTurmas.Completa mudarInicio(
      long turmaId, long alunoId, int desde, UsuarioAtual quem) {
    fila.entrar();
    Turma t = cadastro.paraMudar(turmaId, quem);
    Vinculo v = ativo(turmaId, alunoId);
    List<String> provas = leitura.provas(t);
    Falha.exigir(desde >= 1 && desde <= provas.size());
    if (desde != v.desde()) {
      auditoria.registrar(
          Auditoria.Acao.ALTEROU,
          v.registro(),
          List.of(
              new CampoAuditado("desde", provas.get(v.desde() - 1), provas.get(desde - 1), null)));
      v.comecarNa(desde);
      vinculos.flush();
      String nome = alunos.achar(List.of(alunoId)).get(alunoId).nome();
      anotar(
          Ficha.TURMA,
          turmaId,
          "UNIDADE_INICIAL",
          Map.of("aluno", nome, "unidades", provas.get(desde - 1)),
          quem);
    }
    return leitura.montar(t);
  }

  private Vinculo ativo(long turmaId, long alunoId) {
    return vinculos.findByAlunoIdAndFimIsNullOrderById(alunoId).stream()
        .filter(v -> v.turmaId() == turmaId)
        .findFirst()
        .orElseThrow(Falha::naoEncontrado);
  }

  private void anotar(
      Ficha ficha, long id, String tipo, Map<String, String> dados, UsuarioAtual quem) {
    movimentos.anotar(ficha, id, tipo, dados, quem.nome());
  }
}
