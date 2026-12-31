package br.com.cca.gestao.notificacoes.aplicacao;

import br.com.cca.gestao.compartilhado.avisos.Aviso;
import br.com.cca.gestao.compartilhado.avisos.Avisos;
import br.com.cca.gestao.compartilhado.seguranca.Cargo;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.notificacoes.infra.Caixas;
import br.com.cca.gestao.notificacoes.infra.Caixas.Pessoa;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.function.Predicate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class Entrega implements Avisos {
  private final Caixas caixas;
  private final AoVivo aoVivo;

  Entrega(Caixas caixas, AoVivo aoVivo) {
    this.caixas = caixas;
    this.aoVivo = aoVivo;
  }

  @Override
  public void aQuemPode(String permissao, Aviso aviso, UsuarioAtual autor) {
    entregar(p -> p.permissoes().containsKey(permissao), aviso, autor);
  }

  @Override
  public void aosCargos(Set<Cargo> cargos, String permissao, Aviso aviso, UsuarioAtual autor) {
    entregar(
        p -> cargos.contains(p.cargo()) && p.permissoes().containsKey(permissao), aviso, autor);
  }

  @Override
  public void aEquipe(Collection<Long> colaboradores, Aviso aviso, UsuarioAtual autor) {
    entregar(p -> colaboradores.contains(p.colaboradorId()), aviso, autor);
  }

  private void entregar(Predicate<Pessoa> para, Aviso aviso, UsuarioAtual autor) {
    List<Long> quem =
        caixas.pessoas().stream()
            .filter(p -> autor == null || p.usuarioId() != autor.id())
            .filter(p -> !p.desligados().contains(aviso.tipo()))
            .filter(para)
            .map(Pessoa::usuarioId)
            .toList();
    caixas.entregar(quem, aviso);
    aoVivo.aoGravar(quem);
  }

  @Override
  public void haNovidade() {
    aoVivo.aoGravar();
  }

  @Override
  public void darBaixa(String chave) {
    caixas.darBaixa(chave, null);
  }

  @Override
  public void darBaixa(String chave, UsuarioAtual quem) {
    caixas.darBaixa(chave, quem.id());
  }

  @Override
  public void darBaixa(String chave, Set<Cargo> cargos) {
    caixas.darBaixaNosCargos(chave, cargos);
  }

  @Override
  public void marcarLido(String chave, UsuarioAtual quem) {
    caixas.marcarLido(chave, quem.id());
  }

  @Override
  public void retirar(String chave) {
    caixas.retirar(chave);
  }
}
