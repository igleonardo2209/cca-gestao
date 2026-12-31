package br.com.cca.gestao.paineis.aplicacao;

import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.paineis.dominio.AjusteTv;
import br.com.cca.gestao.paineis.dominio.AvisoTv;
import br.com.cca.gestao.paineis.infra.AjusteTvRepository;
import br.com.cca.gestao.paineis.infra.AvisoTvRepository;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** O que a direção e a secretaria escolhem para a TV. */
@Service
@Transactional
public class ControleDaTv {
  private static final int MENOR_TEMPO = 10;
  private static final int MAIOR_TEMPO = 120;
  private static final int MAX_AVISO = 200;

  /**
   * @param fim vazio: fica até alguém apagar
   */
  public record Aviso(long id, String texto, LocalDate inicio, String fim, String por) {}

  public record Controle(AjusteTv.Dados ajustes, List<Aviso> avisos) {}

  private final AjusteTvRepository ajustes;
  private final AvisoTvRepository avisos;
  private final Fila fila;

  ControleDaTv(AjusteTvRepository ajustes, AvisoTvRepository avisos, Fila fila) {
    this.ajustes = ajustes;
    this.avisos = avisos;
    this.fila = fila;
  }

  @Transactional(readOnly = true)
  public Controle ver() {
    return new Controle(
        ajuste().dados(),
        avisos.findAllByOrderByInicioDescIdDesc().stream()
            .map(a -> {
              var d = a.dados();
              return new Aviso(a.id(), d.texto(), d.inicio(), Datas.texto(d.fim()), a.por());
            })
            .toList());
  }

  private AjusteTv ajuste() {
    return ajustes.findById(AjusteTv.UNICO).orElseThrow();
  }

  public void ajustar(AjusteTv.Dados d) {
    fila.entrar();
    Falha.exigir(d.segundos() >= MENOR_TEMPO && d.segundos() <= MAIOR_TEMPO);
    ajuste().mudar(d);
    ajustes.flush();
  }

  public void escrever(AvisoTv.Dados d, UsuarioAtual quem) {
    fila.entrar();
    avisos.saveAndFlush(new AvisoTv(conferir(d), quem.nome()));
  }

  public void corrigir(long id, AvisoTv.Dados d, UsuarioAtual quem) {
    fila.entrar();
    achar(id).mudar(conferir(d), quem.nome());
    avisos.flush();
  }

  public void apagar(long id) {
    fila.entrar();
    avisos.delete(achar(id));
    avisos.flush();
  }

  private AvisoTv achar(long id) {
    return avisos.findById(id).orElseThrow(Falha::naoEncontrado);
  }

  private static AvisoTv.Dados conferir(AvisoTv.Dados d) {
    String texto = d.texto().strip();
    Falha.exigir(!texto.isEmpty() && texto.length() <= MAX_AVISO);
    Falha.exigir(d.fim() == null || !d.fim().isBefore(d.inicio()));
    return new AvisoTv.Dados(texto, d.inicio(), d.fim());
  }
}
