package br.com.cca.gestao.documentos.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.CadastroDeAlunos.ParaDocumento;
import br.com.cca.gestao.avaliacoes.aplicacao.HistoricoDoAluno;
import br.com.cca.gestao.avaliacoes.aplicacao.HistoricoDoAluno.LivroTerminado;
import br.com.cca.gestao.catalogo.aplicacao.Catalogo;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Horario;
import br.com.cca.gestao.documentos.aplicacao.Conteudo.Cursado;
import br.com.cca.gestao.documentos.aplicacao.Conteudo.EmCurso;
import br.com.cca.gestao.documentos.aplicacao.Conteudo.NaTurma;
import br.com.cca.gestao.documentos.aplicacao.Conteudo.NoIdioma;
import br.com.cca.gestao.frequencia.aplicacao.AulasNosLivros;
import br.com.cca.gestao.turmas.aplicacao.LivrosDasTurmas;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Reúne o que cada documento atesta. Sem o que atestar, recusa. */
@Component
class Redator {
  // O documento é sempre em português, qualquer que seja o idioma da tela.
  private static final List<String> DIAS = List.of("dom", "seg", "ter", "qua", "qui", "sex", "sáb");

  private final LivrosDasTurmas turmas;
  private final AulasNosLivros aulas;
  private final HistoricoDoAluno historico;
  private final Catalogo catalogo;
  private final Certificados certificados;

  Redator(
      LivrosDasTurmas turmas,
      AulasNosLivros aulas,
      HistoricoDoAluno historico,
      Catalogo catalogo,
      Certificados certificados) {
    this.turmas = turmas;
    this.aulas = aulas;
    this.historico = historico;
    this.catalogo = catalogo;
    this.certificados = certificados;
  }

  Conteudo escrever(ParaDocumento a, Pedido p) {
    long id = a.identidade().id();
    return switch (p.tipo()) {
      case MATRICULA -> {
        List<NaTurma> l = matriculas(a);
        if (l.isEmpty()) throw new Falha(409, "documento_sem_turma");
        yield new Conteudo.Matricula(p.tipo(), l);
      }
      case FREQUENCIA -> frequencia(id, p);
      case CONCLUSAO -> {
        Conteudo.Conclusao c = certificado(a, p);
        yield p.certificado() == null ? c : Certificados.corrigir(c, p.certificado());
      }
      case HISTORICO -> historico(a, p);
    };
  }

  /** Como o sistema preenche, sem as correções. */
  Conteudo.Conclusao certificado(ParaDocumento a, Pedido p) {
    long id = a.identidade().id();
    return certificados.preencher(id, a.identidade().nome(), concluido(id, p.livro()));
  }

  List<NaTurma> matriculas(ParaDocumento a) {
    if (!a.ativo()) return List.of();
    return turmas.ondeEstuda(a.identidade().id()).stream()
        .map(m ->
            new NaTurma(
                m.idioma(),
                m.livro(),
                m.nivel(),
                m.turma(),
                m.horarios().stream().map(Redator::horario).collect(Collectors.joining(", ")),
                m.desde()))
        .toList();
  }

  private static String horario(Horario h) {
    return DIAS.get(h.dia()) + " " + h.inicio() + " às " + h.fim();
  }

  private Conteudo frequencia(long alunoId, Pedido p) {
    LocalDate de = Datas.obrigatoria(p.de());
    LocalDate ate = Datas.obrigatoria(p.ate());
    Falha.exigir(!de.isAfter(ate) && !ate.isAfter(Datas.hoje()));
    List<NoIdioma> l =
        aulas.noPeriodo(alunoId, de, ate).entrySet().stream()
            .map(e ->
                new NoIdioma(
                    e.getKey(),
                    e.getValue().presencas(),
                    e.getValue().faltas(),
                    e.getValue().justificadas(),
                    e.getValue().percentual()))
            .toList();
    if (l.isEmpty()) throw new Falha(409, "documento_sem_aulas");
    return new Conteudo.Frequencia(p.tipo(), de, ate, l);
  }

  List<LivroTerminado> concluidos(long alunoId) {
    return historico.terminados(alunoId).stream().filter(LivroTerminado::aprovado).toList();
  }

  static String chave(LivroTerminado r) {
    return r.turmaId() + "-" + r.ciclo();
  }

  LivroTerminado concluido(long alunoId, String chave) {
    return concluidos(alunoId).stream()
        .filter(r -> chave(r).equals(chave))
        .findFirst()
        .orElseThrow(() -> new Falha(409, "documento_sem_conclusao"));
  }

  private Conteudo historico(ParaDocumento a, Pedido p) {
    long id = a.identidade().id();
    var boletins = historico.boletins(id);
    List<Cursado> livros =
        historico.terminados(id).stream()
            .map(r ->
                new Cursado(
                    r.ano(),
                    r.idioma(),
                    r.livro(),
                    r.nivel(),
                    r.media(),
                    percentual(r),
                    r.resultado(),
                    !boletins.containsKey(r.naTurma())))
            .toList();
    List<EmCurso> emCurso = emCurso(a);
    if (livros.isEmpty() && emCurso.isEmpty() && boletins.isEmpty())
      throw new Falha(409, "documento_sem_historico");
    return new Conteudo.Historico(p.tipo(), livros, emCurso, List.copyOf(boletins.values()));
  }

  boolean temHistorico(ParaDocumento a) {
    long id = a.identidade().id();
    return !a.livros().isEmpty() || !historico.terminados(id).isEmpty() || historico.temBoletim(id);
  }

  private List<EmCurso> emCurso(ParaDocumento a) {
    var livros = catalogo.livros();
    return a.livros().stream()
        .map(livros::get)
        .map(l -> new EmCurso(l.idioma(), l.nome(), l.nivel()))
        .toList();
  }

  private static Double percentual(LivroTerminado r) {
    long base = r.presencas() + r.faltas();
    return base == 0 ? null : r.presencas() * 100.0 / base;
  }
}
