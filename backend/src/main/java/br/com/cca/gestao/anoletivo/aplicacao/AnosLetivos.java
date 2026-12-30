package br.com.cca.gestao.anoletivo.aplicacao;

import br.com.cca.gestao.anoletivo.dominio.AnoLetivo;
import br.com.cca.gestao.anoletivo.infra.AnoLetivoRepository;
import br.com.cca.gestao.compartilhado.erro.Falha;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class AnosLetivos {
  public record Visto(int ano, LocalDate inicio, LocalDate fim) {}

  private final AnoLetivoRepository anos;

  AnosLetivos(AnoLetivoRepository anos) {
    this.anos = anos;
  }

  /** O mais novo primeiro. */
  @Transactional(readOnly = true)
  public List<Visto> listar() {
    return anos.findAllByOrderByAnoDesc().stream().map(AnosLetivos::visto).toList();
  }

  @Transactional(readOnly = true)
  public boolean existe(int ano) {
    return anos.existsById(ano);
  }

  /** Fora do ano letivo não há aula. */
  @Transactional(readOnly = true)
  public boolean letivo(LocalDate dia) {
    return listar().stream().anyMatch(a -> !dia.isBefore(a.inicio) && !dia.isAfter(a.fim));
  }

  public Visto criar(int ano, LocalDate inicio, LocalDate fim) {
    conferir(ano, inicio, fim);
    if (anos.existsById(ano)) throw new Falha(409, "ano_repetido");
    return visto(anos.saveAndFlush(new AnoLetivo(ano, inicio, fim)));
  }

  public Visto alterar(int ano, LocalDate inicio, LocalDate fim) {
    AnoLetivo a = anos.findById(ano).orElseThrow(Falha::naoEncontrado);
    conferir(ano, inicio, fim);
    a.mudar(inicio, fim);
    return visto(a);
  }

  private static void conferir(int ano, LocalDate inicio, LocalDate fim) {
    Falha.exigir(ano >= 2000 && ano <= 2999);
    Falha.exigir(inicio.getYear() == ano && fim.getYear() == ano && inicio.isBefore(fim));
  }

  private static Visto visto(AnoLetivo a) {
    return new Visto(a.ano(), a.inicio(), a.fim());
  }
}
