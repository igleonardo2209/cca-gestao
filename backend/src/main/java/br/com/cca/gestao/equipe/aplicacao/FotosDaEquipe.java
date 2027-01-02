package br.com.cca.gestao.equipe.aplicacao;

import br.com.cca.gestao.arquivos.aplicacao.Fotos;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Movimentos;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.equipe.dominio.Colaborador;
import br.com.cca.gestao.equipe.infra.ColaboradorRepository;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Cada pessoa cuida da própria foto; a dos outros, quem edita o cadastro. */
@Service
@Transactional
public class FotosDaEquipe {
  private final ColaboradorRepository colaboradores;
  private final Fotos fotos;
  private final Movimentos movimentos;

  FotosDaEquipe(ColaboradorRepository colaboradores, Fotos fotos, Movimentos movimentos) {
    this.colaboradores = colaboradores;
    this.fotos = fotos;
    this.movimentos = movimentos;
  }

  /** A equipe se vê entre si. */
  @Transactional(readOnly = true)
  public byte[] ver(long id) {
    achar(id);
    return fotos.ler(Fotos.Dono.EQUIPE, id);
  }

  public Fotos.Versao trocar(long id, String imagem, UsuarioAtual quem) {
    Colaborador c = paraMudar(id, quem);
    Fotos.Versao v = fotos.gravar(Fotos.Dono.EQUIPE, c.registro(), imagem);
    anotar(id, "FOTO", quem);
    return v;
  }

  public Fotos.Versao remover(long id, UsuarioAtual quem) {
    Colaborador c = paraMudar(id, quem);
    if (!fotos.apagar(Fotos.Dono.EQUIPE, c.registro())) throw Falha.naoEncontrado();
    anotar(id, "FOTO_REMOVIDA", quem);
    return new Fotos.Versao(0);
  }

  /** A conta da TV não é uma pessoa. */
  private Colaborador achar(long id) {
    return colaboradores
        .findById(id)
        .filter(c -> c.tipo() != Colaborador.Tipo.PAINEL)
        .orElseThrow(Falha::naoEncontrado);
  }

  private Colaborador paraMudar(long id, UsuarioAtual quem) {
    Colaborador c = achar(id);
    if (id != quem.colaboradorId() && !quem.pode(c.tipo().rota() + ":editar"))
      throw new Falha(403, "sem_permissao");
    return colaboradores.travar(id, c.tipo()).orElseThrow(Falha::naoEncontrado);
  }

  private void anotar(long id, String tipo, UsuarioAtual quem) {
    movimentos.anotar(Movimentos.Ficha.EQUIPE, id, tipo, Map.of(), quem.nome());
  }
}
