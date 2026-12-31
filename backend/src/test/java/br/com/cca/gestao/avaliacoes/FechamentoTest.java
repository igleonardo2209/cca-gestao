package br.com.cca.gestao.avaliacoes;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.cca.gestao.apoio.Cliente;
import br.com.cca.gestao.apoio.Cliente.Resposta;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class FechamentoTest extends ComNotas {
  private static final String[] BOAS = {"20", "20", "20", "10", "10"};
  private static final String[] RUINS = {"10", "20", "20", "10", "10"};

  private String rota(Object chave) {
    return "/api/turmas/" + chave + "/fechamento";
  }

  private Resposta avancar(Cliente quem, Object chave, String acao) {
    return quem.pedir("POST", rota(chave), Map.of("acao", acao));
  }

  private Resposta confirmar(String campo, Object valor) {
    return d.pedir("POST", rota(turma), Map.of("acao", "CONFIRMAR", campo, valor));
  }

  private Resposta fechar(Object chave) {
    assertThat(codigo(avancar(p, chave, "FINALIZAR"))).isEqualTo("aceitou");
    assertThat(codigo(avancar(c, chave, "REVISAR"))).isEqualTo("aceitou");
    return avancar(d, chave, "CONFIRMAR");
  }

  /** Reaberto depois de confirmado: quem recomeça é a coordenação. */
  private Resposta fecharDeNovo(Object chave) {
    assertThat(codigo(avancar(c, chave, "FINALIZAR"))).isEqualTo("aceitou");
    assertThat(codigo(avancar(c, chave, "REVISAR"))).isEqualTo("aceitou");
    return avancar(d, chave, "CONFIRMAR");
  }

  private Resposta reabrir(Cliente quem, Object chave) {
    return quem.pedir("POST", rota(chave) + "/reabrir", Map.of("motivo", "Nota errada"));
  }

  private long livroDe(long aluno) {
    return dono.sql("SELECT livro_id FROM percurso WHERE aluno_id = ?")
        .param(aluno)
        .query(Long.class)
        .single();
  }

  private boolean naTurma(long aluno) {
    return contar("vinculo WHERE fim IS NULL AND turma_id = ? AND aluno_id = ?", turma, aluno) == 1;
  }

  /** Muda a escrita da Ana na primeira prova do livro que já passou. */
  private void corrigirNota(String valor) {
    assertThat(reabrir(c, turma + "-1").status()).isEqualTo(200);
    assertThat(lancar(c, turma + "-1", 1, ana, valor).status()).isEqualTo(200);
  }

  @Test
  void comNotaFaltandoNaoAnda() {
    completar(p, turma, ana, BOAS);
    var f = p.get(rota(turma)).corpo();
    assertThat(f.path("acao").asString()).isEqualTo("FINALIZAR");
    assertThat(f.path("proximo").asString()).isEqualTo("Passages 1");
    assertThat(f.path("alunos").get(0).path("resultado").asString()).isEqualTo("APROVADO");
    assertThat(f.path("alunos").get(1).path("resultado").isNull()).isTrue();
    assertThat(f.path("alunos").get(1).path("faltam")).hasSize(8);
    var r = avancar(p, turma, "FINALIZAR");
    assertThat(codigo(r)).isEqualTo("fechamento_pendente");
    assertThat(contar("fechamento")).isZero();
  }

  @Test
  void ninguemPulaEtapaNemCargo() {
    completar(p, turma, ana, BOAS);
    completar(p, turma, beto, BOAS);
    assertThat(codigo(avancar(p, turma, "REVISAR"))).isEqualTo("sem_permissao");
    assertThat(codigo(avancar(c, turma, "CONFIRMAR"))).isEqualTo("sem_permissao");
    assertThat(codigo(avancar(d, turma, "CONFIRMAR"))).isEqualTo("conflito");
    assertThat(codigo(avancar(p, turma, "INVENTADA"))).isEqualTo("dados_invalidos");
    assertThat(avancar(como("outra"), turma, "FINALIZAR").status()).isEqualTo(404);
    var f = avancar(p, turma, "FINALIZAR").corpo();
    assertThat(f.path("etapa").asString()).isEqualTo("FINALIZADA");
    assertThat(f.path("finalizada").path("por").asString()).isEqualTo("professor");
    assertThat(f.path("acao").isNull()).isTrue();
    // Finalizada, a nota trava até reabrir.
    assertThat(codigo(lancar(p, turma, 1, ana, "25"))).isEqualTo("turma_finalizada");
    assertThat(p.get(prova(turma, 1)).corpo().path("podeLancar").asBoolean()).isFalse();
    assertThat(reabrir(p, turma).status()).isEqualTo(403);
    assertThat(codigo(c.pedir("POST", rota(turma) + "/reabrir", Map.of("motivo", " "))))
        .isEqualTo("dados_invalidos");
    assertThat(reabrir(c, turma).corpo().path("reaberta").asBoolean()).isFalse();
    assertThat(codigo(reabrir(c, turma))).isEqualTo("conflito");
    // Ainda não tinha sido confirmada: o próprio professor volta a lançar.
    assertThat(lancar(p, turma, 1, ana, "25").status()).isEqualTo(200);
    assertThat(contar("auditoria WHERE registro_tipo = 'fechamento'")).isEqualTo(2);
  }

  @Test
  void aTurmaSegueComQuemPassou() {
    completar(p, turma, ana, BOAS);
    completar(p, turma, beto, RUINS);
    var f = fechar(turma);
    assertThat(f.status()).isEqualTo(200);
    // O endereço da turma já é o do próximo livro.
    assertThat(f.corpo().path("livro").asString()).isEqualTo("Passages 1");
    assertThat(f.corpo().path("alunos")).hasSize(1);
    assertThat(naTurma(ana)).isTrue();
    assertThat(naTurma(beto)).isFalse();
    assertThat(livroDe(ana)).isEqualTo(5);
    assertThat(livroDe(beto)).isEqualTo(4);
    assertThat(contar("resultado WHERE media = 80 AND resultado = 'APROVADO'")).isEqualTo(1);
    // O livro novo começa vazio, com as próprias provas; o anterior guarda tudo.
    var g = p.get("/api/turmas/" + turma + "/notas").corpo();
    assertThat(g.path("provas")).hasSize(12);
    assertThat(g.path("livros")).hasSize(2);
    assertThat(g.path("alunos").get(0).path("situacao").asString()).isEqualTo("SEM_NOTAS");
    var antigo = p.get("/api/turmas/" + turma + "-1/notas").corpo();
    assertThat(antigo.path("alunos")).hasSize(2);
    assertThat(antigo.path("podeLancar").asBoolean()).isFalse();
    assertThat(codigo(lancar(c, turma + "-1", 1, ana, "25"))).isEqualTo("turma_encerrada");
    var b = p.get("/api/turmas/" + turma + "-1/boletins/" + beto).corpo();
    assertThat(b.path("resultado").asString()).isEqualTo("REPROVADO");
    assertThat(b.path("podeObservar").asBoolean()).isFalse();
    var notas = c.get("/api/alunos/" + ana).corpo().path("notas");
    assertThat(notas).hasSize(2);
    var ano = d.get("/api/anos/" + HOJE.getYear()).corpo().path("turmas");
    assertThat(ano).hasSize(2);
    assertThat(ano.get(0).path("aprovados").asInt() + ano.get(1).path("aprovados").asInt())
        .isEqualTo(1);
    assertThat(como("outra").get("/api/anos/" + HOJE.getYear()).corpo().path("turmas")).isEmpty();
    assertThat(d.get("/api/anos/1990").status()).isEqualTo(404);
  }

  @Test
  void seNinguemPassaATurmaRecomecaJunta() {
    completar(p, turma, ana, RUINS);
    completar(p, turma, beto, RUINS);
    var f = fechar(turma).corpo();
    assertThat(f.path("livro").asString()).isEqualTo("Interchange 3");
    assertThat(f.path("etapa").asString()).isEqualTo("ABERTA");
    assertThat(naTurma(ana) && naTurma(beto)).isTrue();
    assertThat(contar("turma_ciclo WHERE turma_id = ? AND livro_id = 4", turma)).isEqualTo(2);
    assertThat(contar("movimento WHERE tipo = 'LIVRO_REPETIDO'")).isEqualTo(1);
  }

  @Test
  void oUltimoLivroEncerraATurma() {
    livro(6, 1);
    assertThat(formatura()).isEqualTo("FORMANDA");
    completar(p, turma, ana, "45", "20", "8", "8", "4");
    completar(p, turma, beto, "19.99", "25", "10", "10", "5");
    var f = fechar(turma).corpo();
    assertThat(f.path("etapa").asString()).isEqualTo("CONFIRMADA");
    assertThat(f.path("proximo").isNull()).isTrue();
    assertThat(contar("turma WHERE situacao = 'ENCERRADA'")).isEqualTo(1);
    assertThat(contar("percurso WHERE situacao = 'CONCLUIDO' AND aluno_id = ?", ana)).isEqualTo(1);
    assertThat(contar("percurso WHERE situacao = 'EM_CURSO' AND aluno_id = ?", beto)).isEqualTo(1);
    assertThat(naTurma(ana) || naTurma(beto)).isFalse();
    assertThat(formatura()).isEqualTo("FORMADA");
    // Reaberto, o resultado deixa de valer até a nova confirmação.
    assertThat(reabrir(c, turma).status()).isEqualTo(200);
    assertThat(formatura()).isEqualTo("");
  }

  @Test
  void noUltimoInfantilADirecaoPodeEncerrar() {
    noGuessWhat();
    // Do infantil a turma ainda pode seguir para outra coleção.
    assertThat(formatura()).isEqualTo("");
    assertThat(contar("turma WHERE situacao = 'ATIVA'")).isEqualTo(1);
    assertThat(codigo(confirmar("encerrar", true))).isEqualTo("aceitou");
    assertThat(contar("turma WHERE situacao = 'ENCERRADA'")).isEqualTo(1);
    assertThat(contar("percurso WHERE situacao = 'CONCLUIDO' AND aluno_id = ?", ana)).isEqualTo(1);
    assertThat(formatura()).isEqualTo("FORMADA");
  }

  @Test
  void turmaEncerradaSemResultadoNaoSeFormou() {
    livro(6, 1);
    dono.sql("UPDATE turma SET situacao = 'ENCERRADA' WHERE id = ?").param(turma).update();
    assertThat(formatura()).isEmpty();
  }

  /** Como a turma aparece na lista; vazio quando não é formanda nem formada. */
  private String formatura() {
    for (var t : d.get("/api/turmas").corpo())
      if (t.path("id").asString().equals(String.valueOf(turma)))
        return t.path("formatura").asString("");
    throw new AssertionError("turma fora da lista");
  }

  /** Guess What III, o último da coleção, pronto para a direção: Ana aprovada, Beto não. */
  private void noGuessWhat() {
    livro(11, 1);
    completar(p, turma, ana, "20", "30", "30", "20");
    completar(p, turma, beto, "7.99", "30", "30", "20");
    assertThat(codigo(fechar(turma))).isEqualTo("fechamento_sem_destino");
  }

  @Test
  void doGuessWhatADirecaoLevaATurmaParaOInterchange() {
    noGuessWhat();
    var antes = d.get(rota(turma)).corpo();
    List<Long> ids = antes.path("destinos").valueStream().map(l -> l.path("id").asLong()).toList();
    // Só do mesmo idioma, e nunca o próprio livro.
    assertThat(ids).contains(1L, 7L).doesNotContain(11L);
    long espanhol =
        dono.sql("SELECT min(id) FROM livro WHERE idioma_id = 2").query(Long.class).single();
    assertThat(ids).doesNotContain(espanhol);
    assertThat(c.get(rota(turma)).corpo().path("destinos").isNull()).isTrue();
    for (long id : List.of(11L, espanhol, 999L))
      assertThat(codigo(confirmar("livroId", id))).isEqualTo("dados_invalidos");
    var f = confirmar("livroId", 1).corpo();
    assertThat(f.path("livro").asString()).isEqualTo("Interchange Intro");
    assertThat(naTurma(ana)).isTrue();
    assertThat(naTurma(beto)).isFalse();
    assertThat(livroDe(ana)).isEqualTo(1);
    assertThat(contar("percurso WHERE situacao = 'EM_CURSO' AND aluno_id = ?", ana)).isEqualTo(1);
    // Reaberto e confirmado de novo, vale a escolha já feita.
    var passado = d.get(rota(turma + "-1")).corpo();
    assertThat(passado.path("proximo").asString()).isEqualTo("Interchange Intro");
    assertThat(reabrir(c, turma + "-1").status()).isEqualTo(200);
    f = fecharDeNovo(turma + "-1").corpo();
    assertThat(f.path("etapa").asString()).isEqualTo("CONFIRMADA");
    assertThat(f.path("conferir")).isEmpty();
    assertThat(livroDe(ana)).isEqualTo(1);
    assertThat(contar("percurso WHERE situacao = 'CONCLUIDO'")).isZero();
  }

  @Test
  void comProximoLivroNaSequenciaNaoAceitaOutro() {
    completar(p, turma, ana, BOAS);
    completar(p, turma, beto, BOAS);
    avancar(p, turma, "FINALIZAR");
    avancar(c, turma, "REVISAR");
    assertThat(d.get(rota(turma)).corpo().path("destinos").isNull()).isTrue();
    assertThat(codigo(confirmar("livroId", 1))).isEqualTo("conflito");
  }

  @Test
  void corrigidoParaReprovadoSaiDaTurmaEVoltaAoLivro() {
    completar(p, turma, ana, BOAS);
    completar(p, turma, beto, BOAS);
    fechar(turma);
    corrigirNota("10");
    assertThat(contar("resultado")).isZero();
    // Só coordenação e direção mexem no livro reaberto; ninguém muda de lugar ainda.
    assertThat(codigo(lancar(p, turma + "-1", 1, beto, "25"))).isEqualTo("sem_permissao");
    assertThat(codigo(avancar(p, turma + "-1", "FINALIZAR"))).isEqualTo("sem_permissao");
    assertThat(naTurma(ana)).isTrue();
    var f = fecharDeNovo(turma + "-1").corpo();
    assertThat(f.path("conferir")).isEmpty();
    assertThat(naTurma(ana)).isFalse();
    assertThat(livroDe(ana)).isEqualTo(4);
    assertThat(naTurma(beto)).isTrue();
    assertThat(livroDe(beto)).isEqualTo(5);
    // Quem não mudou não ganha outro registro na ficha.
    assertThat(contar("movimento WHERE tipo = 'APROVADO' AND ficha_id = ?", beto)).isEqualTo(1);
    // O livro atual não recebe mais nota da Ana, e o anterior continua com ela.
    assertThat(p.get(prova(turma, 1)).corpo().path("alunos")).hasSize(1);
    assertThat(p.get("/api/turmas/" + turma + "-1/notas").corpo().path("alunos")).hasSize(2);
  }

  @Test
  void corrigidoParaAprovadoVaiParaOProximoLivro() {
    completar(p, turma, ana, RUINS);
    completar(p, turma, beto, BOAS);
    fechar(turma);
    assertThat(livroDe(ana)).isEqualTo(4);
    corrigirNota("20");
    // A escrita das outras provas também precisa passar.
    for (int n = 2; n <= 8; n++) lancar(c, turma + "-1", n, ana, "20");
    var f = fecharDeNovo(turma + "-1").corpo();
    assertThat(f.path("conferir")).isEmpty();
    assertThat(livroDe(ana)).isEqualTo(5);
    // Voltar para a turma é decisão da secretaria.
    assertThat(naTurma(ana)).isFalse();
  }

  @Test
  void quemJaTemNotaNoLivroNovoFicaParaConferir() {
    completar(p, turma, ana, BOAS);
    completar(p, turma, beto, BOAS);
    fechar(turma);
    assertThat(lancar(p, turma, 1, ana, "40").status()).isEqualTo(200);
    corrigirNota("10");
    var f = fecharDeNovo(turma + "-1").corpo();
    assertThat(f.path("conferir").get(0).asString()).isEqualTo("Ana");
    assertThat(naTurma(ana)).isTrue();
    assertThat(livroDe(ana)).isEqualTo(5);
    // O resultado do livro mudou mesmo assim.
    assertThat(contar("resultado WHERE aluno_id = ? AND resultado = 'REPROVADO'", ana))
        .isEqualTo(1);
  }

  @Test
  void aSecretariaSoConsulta() {
    Cliente s = como(Cargo.SECRETARIA);
    var f = s.get(rota(turma)).corpo();
    assertThat(f.path("acao").isNull()).isTrue();
    assertThat(f.path("podeReabrir").asBoolean()).isFalse();
    assertThat(avancar(s, turma, "FINALIZAR").status()).isEqualTo(403);
  }

  @Test
  void turmaSemAlunosNaoFecha() {
    long vazia = turma("Vazia", daniel, "00:00", "23:59");
    assertThat(codigo(avancar(p, vazia, "FINALIZAR"))).isEqualTo("fechamento_sem_alunos");
  }
}
