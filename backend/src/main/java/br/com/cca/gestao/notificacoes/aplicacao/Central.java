package br.com.cca.gestao.notificacoes.aplicacao;

import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.AvisosDoDia;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.notificacoes.infra.Caixas;
import br.com.cca.gestao.notificacoes.infra.Caixas.Guardada;
import java.time.Duration;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** O sino de cada pessoa. */
@Service
@Transactional
public class Central {
  /** Na tela aparecem as últimas; as anteriores continuam guardadas. */
  private static final int NA_TELA = 200;

  private static final Duration INTERVALO = Duration.ofMinutes(10);

  public record Vista(long naoLidas, List<Guardada> itens, Set<Aviso.Tipo> desligados) {}

  private final Caixas caixas;
  private final List<AvisosDoDia> doDia;

  Central(Caixas caixas, List<AvisosDoDia> doDia) {
    this.caixas = caixas;
    this.doDia = doDia;
  }

  /** Consultar também procura o que o dia trouxe de novo. */
  public Vista consultar(UsuarioAtual quem) {
    if (quem.cargo() != Cargo.PAINEL) conferir(quem);
    return ver(quem);
  }

  private void conferir(UsuarioAtual quem) {
    Instant agora = Instant.now();
    Instant ultima = caixas.travar(quem.id());
    boolean tudo =
        ultima == null
            || ultima.isBefore(agora.minus(INTERVALO))
            || !ultima.atZone(Datas.ZONA).toLocalDate().equals(Datas.hoje());
    Set<String> ja = caixas.chaves(quem.id());
    Set<Aviso.Tipo> desligados = caixas.desligados(quem.id());
    for (AvisosDoDia d : doDia)
      if (tudo || !d.pesado())
        for (Aviso a : d.novos(quem, ja))
          if (!desligados.contains(a.tipo())) caixas.entregar(List.of(quem.id()), a);
    if (tudo) caixas.conferida(quem.id(), agora);
  }

  private Vista ver(UsuarioAtual quem) {
    return new Vista(
        caixas.naoLidas(quem.id()),
        caixas.ultimas(quem.id(), NA_TELA),
        caixas.desligados(quem.id()));
  }

  public Vista marcar(long id, boolean lida, UsuarioAtual quem) {
    if (!caixas.marcar(quem.id(), id, lida)) throw Falha.naoEncontrado();
    return ver(quem);
  }

  public Vista marcarTodas(UsuarioAtual quem) {
    caixas.marcarTodas(quem.id());
    return ver(quem);
  }

  public Vista desligar(List<Aviso.Tipo> tipos, UsuarioAtual quem) {
    Falha.exigir(tipos.stream().allMatch(Aviso.Tipo::opcional));
    Set<Aviso.Tipo> novos = EnumSet.noneOf(Aviso.Tipo.class);
    novos.addAll(tipos);
    caixas.travar(quem.id());
    caixas.desligar(quem.id(), novos);
    // O que voltou a ser ligado aparece na próxima consulta, sem esperar o intervalo.
    caixas.conferida(quem.id(), null);
    return ver(quem);
  }
}
