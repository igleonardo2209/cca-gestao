package br.com.cca.gestao.dashboard.aplicacao;

import br.com.cca.gestao.alunos.aplicacao.AlunosVisiveis;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.equipe.aplicacao.Equipe;
import br.com.cca.gestao.turmas.aplicacao.LeituraDeTurmas;
import java.text.Collator;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Cada tipo de pessoa só aparece para quem já pode ver o cadastro dela. */
@Service
@Transactional(readOnly = true)
public class Aniversarios {
  /**
   * @param tipo alunos, professores ou funcionarios
   * @param dia sem o ano: a idade não aparece
   * @param grupos turmas do aluno ou setor de quem trabalha na escola
   */
  public record Aniversariante(
      long id, String tipo, String nome, int dia, List<String> grupos, boolean hoje) {}

  private final AlunosVisiveis alunos;
  private final LeituraDeTurmas turmas;
  private final Equipe equipe;

  Aniversarios(AlunosVisiveis alunos, LeituraDeTurmas turmas, Equipe equipe) {
    this.alunos = alunos;
    this.turmas = turmas;
    this.equipe = equipe;
  }

  public List<Aniversariante> doMes(int mes, UsuarioAtual quem) {
    Falha.exigir(mes >= 1 && mes <= 12);
    return doMes(
        mes, alunos.listar(quem), quem.pode("turmas:ver") ? turmas.listar(quem) : List.of(), quem);
  }

  List<Aniversariante> doMes(
      int mes,
      List<AlunosVisiveis.Visto> visiveis,
      List<LeituraDeTurmas.Resumo> dela,
      UsuarioAtual quem) {
    Map<Long, List<String>> grupos = new HashMap<>();
    for (var t : dela)
      if (t.ativa())
        for (long id : t.alunoIds())
          grupos.computeIfAbsent(id, k -> new ArrayList<>()).add(t.nome());
    List<Aniversariante> l = new ArrayList<>();
    for (var a : visiveis)
      if (a.ativo() && a.nascimento() != null && a.nascimento().getMonthValue() == mes)
        l.add(
            novo(
                a.id(),
                "alunos",
                a.nome(),
                a.nascimento(),
                grupos.getOrDefault(a.id(), List.of())));
    for (var c : equipe.aniversarios())
      if (c.nascimento().getMonthValue() == mes && quem.pode(c.tipo() + ":ver"))
        l.add(
            novo(
                c.id(),
                c.tipo(),
                c.nome(),
                c.nascimento(),
                c.setor().isEmpty() ? List.of() : List.of(c.setor())));
    l.sort(
        Comparator.comparingInt(Aniversariante::dia)
            .thenComparing(Aniversariante::nome, Collator.getInstance(Locale.of("pt", "BR"))));
    return l;
  }

  private static Aniversariante novo(
      long id, String tipo, String nome, LocalDate nascimento, List<String> grupos) {
    return new Aniversariante(
        id, tipo, nome, nascimento.getDayOfMonth(), grupos, faz(nascimento, Datas.hoje()));
  }

  /** Quem faz 29 de fevereiro é lembrado no dia 28 nos anos comuns. */
  static boolean faz(LocalDate nascimento, LocalDate dia) {
    return nascimento.withYear(dia.getYear()).equals(dia);
  }
}
