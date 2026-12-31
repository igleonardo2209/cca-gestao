package br.com.cca.gestao.matriculas.aplicacao;

import br.com.cca.gestao.compartilhado.auditoria.Auditavel;
import br.com.cca.gestao.compartilhado.auditoria.Auditoria;
import br.com.cca.gestao.compartilhado.auditoria.CampoAuditado;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.matriculas.infra.ContratosNoBanco;
import br.com.cca.gestao.matriculas.infra.Cursos;
import br.com.cca.gestao.matriculas.infra.Cursos.Periodo;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** O período que a direção abre todo ano, e quem falta renovar, idioma por idioma. */
@Service
@Transactional
public class Rematriculas {
  public record DoAno(
      int ano, LocalDate inicio, LocalDate fim, boolean aberto, List<Cursos.Renovacao> alunos) {}

  public record Painel(List<ContratoResumo> contratos, DoAno periodo) {}

  private final Cursos cursos;
  private final ContratosNoBanco contratos;
  private final Auditoria auditoria;

  Rematriculas(Cursos cursos, ContratosNoBanco contratos, Auditoria auditoria) {
    this.cursos = cursos;
    this.contratos = contratos;
    this.auditoria = auditoria;
  }

  static boolean aberto(Periodo p, LocalDate dia) {
    return !dia.isBefore(p.inicio()) && !dia.isAfter(p.fim());
  }

  /** O período aberto hoje; senão, o do ano mais novo. */
  @Transactional(readOnly = true)
  public Painel painel() {
    LocalDate hoje = Datas.hoje();
    List<Periodo> l = cursos.periodos();
    Periodo p =
        l.stream()
            .filter(x -> aberto(x, hoje))
            .findFirst()
            .orElse(l.isEmpty() ? null : l.getFirst());
    return new Painel(
        contratos.recentes(),
        p == null
            ? null
            : new DoAno(p.ano(), p.inicio(), p.fim(), aberto(p, hoje), cursos.renovacoes(p.ano())));
  }

  public Painel gravar(int ano, String inicio, String fim) {
    Periodo d = new Periodo(ano, Datas.obrigatoria(inicio), Datas.obrigatoria(fim));
    Falha.exigir(RedatorDeContratos.anos().contains(ano) && !d.fim().isBefore(d.inicio()));
    Periodo a = cursos.periodos().stream().filter(x -> x.ano() == ano).findFirst().orElse(null);
    if (!d.equals(a)) {
      cursos.gravar(d);
      List<CampoAuditado> campos = new ArrayList<>();
      if (a == null || !a.inicio().equals(d.inicio()))
        campos.add(campo("inicio", a == null ? null : a.inicio(), d.inicio()));
      if (a == null || !a.fim().equals(d.fim()))
        campos.add(campo("fim", a == null ? null : a.fim(), d.fim()));
      auditoria.registrar(
          a == null ? Auditoria.Acao.CRIOU : Auditoria.Acao.ALTEROU,
          new Auditavel.Registro(
              "matriculas", "rematricula", "" + ano, null, null, "" + ano, "/matriculas"),
          campos);
    }
    return painel();
  }

  private static CampoAuditado campo(String nome, LocalDate de, LocalDate para) {
    return new CampoAuditado(nome, de == null ? null : de.toString(), para.toString(), null);
  }
}
