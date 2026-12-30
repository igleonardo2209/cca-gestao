package br.com.cca.gestao.equipe.aplicacao;

import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.equipe.dominio.Colaborador;
import br.com.cca.gestao.equipe.infra.AusenciaRepository;
import br.com.cca.gestao.equipe.infra.ColaboradorRepository;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Porta do módulo da equipe para os demais. */
@Service
@Transactional(readOnly = true)
public class Equipe {
  private final ColaboradorRepository colaboradores;
  private final AusenciaRepository ausencias;

  Equipe(ColaboradorRepository colaboradores, AusenciaRepository ausencias) {
    this.ausencias = ausencias;
    this.colaboradores = colaboradores;
  }

  public Optional<Pessoa> achar(long id) {
    return colaboradores.findById(id).map(Equipe::pessoa);
  }

  public Optional<Professor> professor(long id) {
    return colaboradores
        .findByIdAndTipo(id, Colaborador.Tipo.PROFESSOR)
        .map(c -> {
          Colaborador.Dados d = c.dados();
          return new Professor(
              c.id(),
              d.nome(),
              d.ativo(),
              d.idiomas(),
              d.disponibilidade(),
              ausencias.findByColaboradorIdInOrderById(List.of(id)).stream()
                  .map(a -> new Professor.Ausencia(a.tipo().name(), a.inicio(), a.fim()))
                  .toList());
        });
  }

  /** Inclui as contas da TV, que têm nome e número, mas não são de ninguém. */
  public List<Pessoa> todas() {
    return colaboradores.findAll().stream().map(Equipe::pessoa).toList();
  }

  public List<Pessoa> ativas() {
    return colaboradores.findByAtivoTrueAndTipoNotOrderByNome(Colaborador.Tipo.PAINEL).stream()
        .map(Equipe::pessoa)
        .toList();
  }

  @Transactional
  public Pessoa cadastrarFuncionario(String nome, String email, String cargo) {
    return cadastrar("FUN", Colaborador.Tipo.FUNCIONARIO, nome, email, cargo);
  }

  /** O cadastro da TV da recepção. */
  @Transactional
  public Pessoa cadastrarPainel(String nome) {
    return cadastrar("TV", Colaborador.Tipo.PAINEL, nome, "", "PAINEL");
  }

  private Pessoa cadastrar(
      String prefixo, Colaborador.Tipo tipo, String nome, String email, String cargo) {
    String codigo = "%s%03d".formatted(prefixo, colaboradores.contar(tipo) + 1);
    return pessoa(
        colaboradores.saveAndFlush(
            new Colaborador(
                codigo,
                tipo,
                nome,
                email,
                cargo,
                tipo == Colaborador.Tipo.PAINEL ? null : Datas.hoje())));
  }

  private static Pessoa pessoa(Colaborador c) {
    return new Pessoa(
        c.id(), c.codigo(), c.tipo().rota(), c.nome(), c.email(), c.cargo(), c.ativo());
  }
}
