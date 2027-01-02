package br.com.cca.gestao.relatorios.aplicacao;

import br.com.cca.gestao.relatorios.aplicacao.Tabela.Linha;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas;
import br.com.cca.gestao.turmas.aplicacao.TurmaEmAula;
import br.com.cca.gestao.turmas.aplicacao.TurmaNoLivro;
import br.com.cca.gestao.turmas.aplicacao.TurmasEmAula;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

@Component
class SobreTurmas {
  private final LeituraDeTurmas leitura;
  private final TurmasEmAula turmas;

  SobreTurmas(LeituraDeTurmas leitura, TurmasEmAula turmas) {
    this.leitura = leitura;
    this.turmas = turmas;
  }

  Tabela ocupacao(Consulta c) {
    Map<Long, LeituraDeTurmas.Resumo> resumos =
        leitura.listar(c.quem()).stream()
            .collect(Collectors.toMap(LeituraDeTurmas.Resumo::id, Function.identity()));
    List<Linha> linhas = new ArrayList<>();
    long lugares = 0;
    long ocupados = 0;
    for (TurmaNoLivro t : c.atuais(true)) {
      LeituraDeTurmas.Resumo r = resumos.get(t.turmaId());
      boolean ativa = t.emCurso();
      String situacao = ativa ? "turmas." + r.lotacao().name() : "turmas.encerrada";
      if (!c.situacao(situacao)) continue;
      int alunos = r.alunoIds().size();
      if (ativa) {
        lugares += r.capacidade();
        ocupados += alunos;
      }
      linhas.add(
          Partes.doLivro(t)
              .com("nivel", t.nivel())
              .com("alunos", alunos)
              .com("capacidade", r.capacidade())
              .com("vagas", ativa ? r.vagas() : null)
              .com("ocupacao", ativa ? Contas.parte(alunos, r.capacidade()) : null)
              .com("situacao", situacao));
    }
    linhas.sort(Comparator.comparing(l -> l.texto("turma"), Contas.alfabetica()));
    return new Tabela(
        Tabela.juntar(
            Partes.DO_LIVRO,
            Tabela.textos("nivel"),
            Tabela.numeros("alunos", "capacidade", "vagas"),
            Tabela.percentual("ocupacao"),
            Tabela.chaves("situacao")),
        linhas,
        List.of(
            Tabela.total(
                "turmas_ativas", linhas.stream().filter(l -> l.get("vagas") != null).count()),
            Tabela.total("vagas", Tabela.soma(linhas, "vagas")),
            Tabela.percentual("ocupacao", Contas.parte(ocupados, lugares))));
  }

  /** O filtro de professor vale para quem faltou e para quem substituiu. */
  Tabela substituicoes(Consulta c, Map<Long, List<LocalDate>> dadas) {
    List<Linha> linhas = new ArrayList<>();
    for (TurmaEmAula t : turmas.visiveis(TipoDeRelatorio.Exigida.TURMAS, c.quem())) {
      if (!c.turma(t.id()) || !c.idioma(t.idioma())) continue;
      for (TurmaEmAula.Substituto s : t.substitutos()) {
        if (!c.tocaOPeriodo(s.inicio(), s.fim())) continue;
        if (!c.professor(s.id()) && !c.professor(s.titularId())) continue;
        linhas.add(
            new Linha()
                .com("turma", t.nome())
                .com("idioma", t.idioma())
                .com("titular", c.nome(s.titularId()))
                .com("substituto", c.nome(s.id()))
                .com("inicio", s.inicio())
                .com("fim", s.fim())
                .com(
                    "aulas",
                    dadas.getOrDefault(t.id(), List.of()).stream()
                        .filter(d -> !d.isBefore(s.inicio()) && !d.isAfter(s.fim()))
                        .count()));
      }
    }
    linhas.sort(
        Comparator.comparing((Linha l) -> (LocalDate) l.get("inicio"))
            .reversed()
            .thenComparing(l -> l.texto("turma"), Contas.alfabetica()));
    return new Tabela(
        Tabela.juntar(
            Tabela.textos("turma", "idioma", "titular", "substituto"),
            Tabela.datas("inicio", "fim"),
            Tabela.numeros("aulas")),
        linhas,
        List.of(Tabela.total("substituicoes", linhas.size())));
  }
}
