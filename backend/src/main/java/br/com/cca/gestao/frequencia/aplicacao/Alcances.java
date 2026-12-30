package br.com.cca.gestao.frequencia.aplicacao;

import br.com.cca.gestao.anoletivo.aplicacao.AnosLetivos;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.Alcance;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.frequencia.dominio.Aula;
import br.com.cca.gestao.frequencia.infra.AulaRepository;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import java.time.LocalDate;
import java.util.Optional;
import org.springframework.stereotype.Component;

/** O que cada pessoa pode fazer em cada aula. */
@Component
class Alcances {
  /** A turma no dia, com a aula se a chamada já foi salva. */
  record Dia(TurmaEmAula turma, LocalDate data, Optional<Aula> aula) {}

  private final TurmasEmAula turmas;
  private final AulaRepository aulas;
  private final AnosLetivos anos;

  Alcances(TurmasEmAula turmas, AulaRepository aulas, AnosLetivos anos) {
    this.turmas = turmas;
    this.aulas = aulas;
    this.anos = anos;
  }

  TurmaEmAula turma(long id, UsuarioAtual quem) {
    return turmas.visivel(id, "frequencia:ver", quem).orElseThrow(Falha::naoEncontrado);
  }

  Dia dia(long turmaId, String texto, UsuarioAtual quem) {
    TurmaEmAula t = turma(turmaId, quem);
    if (!Datas.valida(texto)) throw Falha.naoEncontrado();
    LocalDate data = Datas.ler(texto);
    Optional<Aula> aula = aulas.findByTurmaIdAndData(turmaId, data);
    if (aula.isEmpty() && (data.getYear() < t.ano() || !anos.letivo(data)))
      throw Falha.naoEncontrado();
    return new Dia(t, data, aula);
  }

  Dia paraMudar(long turmaId, String texto, UsuarioAtual quem) {
    Dia d = dia(turmaId, texto, quem);
    if (!d.turma.ativa()) throw new Falha(409, "turma_encerrada");
    return d;
  }

  /** Titular, em qualquer data; substituto, só no período dele; quem alcança todas, sempre. */
  boolean registra(TurmaEmAula t, LocalDate data, UsuarioAtual quem) {
    return alcanca("chamada:registrar", t, data, quem);
  }

  boolean planeja(TurmaEmAula t, LocalDate data, UsuarioAtual quem) {
    return alcanca("planejamento:editar", t, data, quem);
  }

  boolean justifica(TurmaEmAula t, UsuarioAtual quem) {
    return alcanca("faltas:justificar", t, Datas.hoje(), quem);
  }

  boolean aprova(UsuarioAtual quem) {
    return quem.pode("chamada:aprovar");
  }

  private static boolean alcanca(
      String permissao, TurmaEmAula t, LocalDate data, UsuarioAtual quem) {
    Alcance a = quem.permissoes().get(permissao);
    return t.ativa() && (a == Alcance.TODOS || (a != null && t.daAula(quem.colaboradorId(), data)));
  }
}
