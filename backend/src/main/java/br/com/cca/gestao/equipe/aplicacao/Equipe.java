package br.com.cca.gestao.equipe.aplicacao;

import br.com.cca.gestao.equipe.dominio.Colaborador;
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

  Equipe(ColaboradorRepository colaboradores) {
    this.colaboradores = colaboradores;
  }

  public Optional<Pessoa> achar(long id) {
    return colaboradores.findById(id).map(Equipe::pessoa);
  }

  public List<Pessoa> todas() {
    return colaboradores.findAll().stream().map(Equipe::pessoa).toList();
  }

  public List<Pessoa> ativas() {
    return colaboradores.findByAtivoTrueOrderByNome().stream().map(Equipe::pessoa).toList();
  }

  @Transactional
  public Pessoa cadastrarFuncionario(String nome, String email, String cargo) {
    var tipo = Colaborador.Tipo.FUNCIONARIO;
    String codigo = "FUN%03d".formatted(colaboradores.contar(tipo) + 1);
    return pessoa(colaboradores.saveAndFlush(new Colaborador(codigo, tipo, nome, email, cargo)));
  }

  private static Pessoa pessoa(Colaborador c) {
    return new Pessoa(
        c.id(), c.codigo(), c.tipo().rota(), c.nome(), c.email(), c.cargo(), c.ativo());
  }
}
