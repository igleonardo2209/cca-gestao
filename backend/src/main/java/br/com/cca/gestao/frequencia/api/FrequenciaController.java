package br.com.cca.gestao.frequencia.api;

import br.com.cca.gestao.compartilhado.seguranca.Exige;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Paginas;
import br.com.cca.gestao.frequencia.aplicacao.AulasDoProfessor;
import br.com.cca.gestao.frequencia.aplicacao.Chamada;
import br.com.cca.gestao.frequencia.aplicacao.LeituraDeAulas;
import br.com.cca.gestao.frequencia.aplicacao.LeituraDeAulas.AulaCompleta;
import br.com.cca.gestao.frequencia.aplicacao.PainelDeFrequencia;
import br.com.cca.gestao.frequencia.aplicacao.Tarefas;
import br.com.cca.gestao.frequencia.dominio.Aula;
import br.com.cca.gestao.frequencia.dominio.Presenca;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
class FrequenciaController {
  private static final String VER = "frequencia:ver";
  private static final String REGISTRAR = "chamada:registrar";
  private static final String APROVAR = "chamada:aprovar";
  private static final String AULA = "/turmas/{id}/aulas/{data}";
  private static final int TEXTO = 5000;

  record Marcacao(
      @NotNull Long alunoId,
      @NotNull Presenca.Situacao situacao,
      @NotNull @Size(max = 500) String justificativa) {}

  record Conteudo(
      @NotNull @Size(max = TEXTO) String conteudo,
      @NotNull @Size(max = TEXTO) String atividades,
      @NotNull @Size(max = TEXTO) String observacao,
      @NotNull @Size(max = 500) String tarefa,
      Paginas tarefaPaginas,
      Integer tarefaUnidade,
      Paginas paginas) {
    Aula.Conteudo valor() {
      return new Aula.Conteudo(
          conteudo, atividades, observacao, paginas, tarefa, tarefaPaginas, tarefaUnidade);
    }
  }

  record NovaAula(
      @NotNull @Size(max = 200) List<@NotNull @Valid Marcacao> presencas,
      @NotNull @Size(max = TEXTO) String conteudo,
      @NotNull @Size(max = TEXTO) String atividades,
      @NotNull @Size(max = TEXTO) String observacao,
      @NotNull @Size(max = 500) String tarefa,
      Paginas tarefaPaginas,
      Integer tarefaUnidade,
      Paginas paginas) {
    Aula.Conteudo valor() {
      return new Aula.Conteudo(
          conteudo, atividades, observacao, paginas, tarefa, tarefaPaginas, tarefaUnidade);
    }
  }

  record Entregue(@NotNull Long alunoId, @NotNull Aula.Entrega situacao) {}

  record Conferencia(
      @NotNull String origem, @NotNull @Size(max = 200) List<@NotNull @Valid Entregue> entregas) {}

  record Justificativa(@NotNull Long alunoId, @NotNull @Size(max = 500) String texto) {}

  record Pedido(
      @NotNull @Size(max = 200) List<@NotNull @Valid Marcacao> presencas,
      @NotNull @Size(max = 500) String motivo) {}

  record Decisao(@NotNull Boolean aprovar) {}

  private final PainelDeFrequencia painel;
  private final AulasDoProfessor minhas;
  private final LeituraDeAulas leitura;
  private final Chamada chamada;
  private final Tarefas tarefas;

  FrequenciaController(
      PainelDeFrequencia painel,
      AulasDoProfessor minhas,
      LeituraDeAulas leitura,
      Chamada chamada,
      Tarefas tarefas) {
    this.tarefas = tarefas;
    this.painel = painel;
    this.minhas = minhas;
    this.leitura = leitura;
    this.chamada = chamada;
  }

  private static Map<Long, Presenca> marcadas(List<Marcacao> l) {
    return Chamada.semRepetir(
        l.stream()
            .map(p -> Map.entry(p.alunoId(), new Presenca(p.situacao(), p.justificativa())))
            .toList());
  }

  @Exige(VER)
  @GetMapping("/frequencia")
  PainelDeFrequencia.Painel painel(
      @AuthenticationPrincipal UsuarioAtual quem,
      @RequestParam(required = false) String de,
      @RequestParam(required = false) String ate) {
    return painel.ver(Datas.ler(de), Datas.ler(ate), quem);
  }

  @Exige(REGISTRAR)
  @GetMapping("/aulas/minhas")
  AulasDoProfessor.Minhas minhas(@AuthenticationPrincipal UsuarioAtual quem) {
    return minhas.ver(quem);
  }

  @Exige(APROVAR)
  @GetMapping("/correcoes")
  List<LeituraDeAulas.CorrecaoVista> correcoes() {
    return leitura.correcoesPendentes();
  }

  @Exige(APROVAR)
  @PostMapping("/correcoes/{id}")
  List<LeituraDeAulas.CorrecaoVista> decidir(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @Valid @RequestBody Decisao d) {
    chamada.decidir(id, d.aprovar(), quem);
    return leitura.correcoesPendentes();
  }

  @Exige(VER)
  @GetMapping("/turmas/{id}/aulas")
  LeituraDeAulas.AulasDaTurma listar(
      @AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return leitura.listar(id, quem);
  }

  @Exige(VER)
  @GetMapping(AULA)
  AulaCompleta ver(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable String data) {
    return leitura.ver(id, data, quem);
  }

  @Exige(REGISTRAR)
  @PostMapping(AULA)
  AulaCompleta registrar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable String data,
      @Valid @RequestBody NovaAula a) {
    return chamada.registrar(id, data, marcadas(a.presencas()), a.valor(), quem);
  }

  @Exige(REGISTRAR)
  @PutMapping(AULA + "/conteudo")
  AulaCompleta escrever(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable String data,
      @Valid @RequestBody Conteudo c) {
    return chamada.escrever(id, data, c.valor(), quem);
  }

  @Exige(REGISTRAR)
  @PutMapping(AULA + "/tarefa")
  AulaCompleta conferirTarefa(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable String data,
      @Valid @RequestBody Conferencia c) {
    return chamada.conferirTarefa(
        id,
        data,
        Datas.obrigatoria(c.origem()),
        Chamada.semRepetir(
            c.entregas().stream().map(e -> Map.entry(e.alunoId(), e.situacao())).toList()),
        quem);
  }

  @Exige("faltas:justificar")
  @PostMapping(AULA + "/justificativas")
  AulaCompleta justificar(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable String data,
      @Valid @RequestBody Justificativa j) {
    return chamada.justificar(id, data, j.alunoId(), j.texto(), quem);
  }

  /** Quem faz a chamada pede; quem aprova corrige na hora. O serviço confere qual dos dois. */
  @Exige(VER)
  @PostMapping(AULA + "/correcoes")
  AulaCompleta corrigir(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable String data,
      @Valid @RequestBody Pedido p) {
    return chamada.corrigir(id, data, marcadas(p.presencas()), p.motivo(), quem);
  }

  @Exige(APROVAR)
  @DeleteMapping(AULA)
  AulaCompleta excluir(
      @AuthenticationPrincipal UsuarioAtual quem,
      @PathVariable long id,
      @PathVariable String data) {
    return chamada.excluir(id, data, quem);
  }

  @Exige(VER)
  @GetMapping("/turmas/{id}/tarefas")
  Tarefas.DaTurma tarefas(@AuthenticationPrincipal UsuarioAtual quem, @PathVariable long id) {
    return tarefas.da(id, quem);
  }
}
