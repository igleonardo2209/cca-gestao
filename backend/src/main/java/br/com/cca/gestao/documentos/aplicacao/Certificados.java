package br.com.cca.gestao.documentos.aplicacao;

import br.com.cca.gestao.avaliacoes.aplicacao.HistoricoDoAluno.LivroTerminado;
import br.com.cca.gestao.compartilhado.auditoria.CampoAuditado;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.documentos.aplicacao.Conteudo.Conclusao;
import br.com.cca.gestao.matriculas.aplicacao.HorasDoCurso;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import org.springframework.stereotype.Component;

/** O certificado sai preenchido. A direção pode corrigir, e a correção fica na auditoria (D132). */
@Component
class Certificados {
  /** Pelo CEFR. O que vem depois do ponto, como em B2.1, é divisão do curso. */
  private static final Map<String, String> NIVEIS =
      Map.of(
          "Pre-A1", "Starter",
          "A1", "Beginner",
          "A2", "Elementary",
          "B1", "Intermediate",
          "B2", "Upper Intermediate",
          "C1", "Advanced",
          "C2", "Proficiency");

  /** O certificado de espanhol sai todo em espanhol. */
  private static final Map<String, String> NIVEIS_EM_ESPANHOL =
      Map.of(
          "Pre-A1", "Inicial",
          "A1", "Principiante",
          "A2", "Elemental",
          "B1", "Intermedio",
          "B2", "Intermedio Alto",
          "C1", "Avanzado",
          "C2", "Maestría");

  private static final Map<String, Function<Conclusao, Object>> CAMPOS =
      Map.of(
          "nome", Conclusao::aluno,
          "livro", Conclusao::livro,
          "nivel", Conclusao::nivel,
          "nivelNome", Conclusao::nivelNome,
          "cargaHoraria", Conclusao::horas,
          "data", Conclusao::em);

  private final HorasDoCurso horas;

  Certificados(HorasDoCurso horas) {
    this.horas = horas;
  }

  Conclusao preencher(long alunoId, String nome, LivroTerminado r) {
    return new Conclusao(
        Pedido.Tipo.CONCLUSAO,
        nome,
        r.idioma(),
        r.livro(),
        r.nivel(),
        nomeDoNivel(r.nivel(), r.idioma()),
        horas.de(alunoId, r.idioma(), r.livro(), r.ano()).orElse(null),
        r.em());
  }

  static String nomeDoNivel(String nivel, String idioma) {
    if (nivel == null) return null;
    var nomes = "Espanhol".equals(idioma) ? NIVEIS_EM_ESPANHOL : NIVEIS;
    return nomes.get(nivel.split("\\.")[0]);
  }

  static Conclusao corrigir(Conclusao c, Pedido.Certificado e) {
    LocalDate em = Datas.obrigatoria(e.em());
    Falha.exigir(!em.isAfter(Datas.hoje()));
    return new Conclusao(
        c.tipo(),
        e.aluno().strip(),
        c.idioma(),
        e.livro().strip(),
        ouNada(e.nivel()),
        ouNada(e.nivelNome()),
        e.horas(),
        em);
  }

  static List<CampoAuditado> mudancas(Conclusao de, Conclusao para) {
    List<CampoAuditado> l = new ArrayList<>();
    CAMPOS.entrySet().stream()
        .sorted(Map.Entry.comparingByKey())
        .forEach(c -> {
          Object a = c.getValue().apply(de);
          Object b = c.getValue().apply(para);
          if (!Objects.equals(a, b)) l.add(new CampoAuditado(c.getKey(), a, b, null));
        });
    return l;
  }

  private static String ouNada(String s) {
    return s.isBlank() ? null : s.strip();
  }
}
