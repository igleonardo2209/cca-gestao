package br.com.cca.gestao.equipe.aplicacao;

import br.com.cca.gestao.compartilhado.privacidade.DadosPessoais;
import br.com.cca.gestao.compartilhado.privacidade.Secao;
import br.com.cca.gestao.compartilhado.privacidade.Secoes;
import br.com.cca.gestao.compartilhado.privacidade.Titular;
import br.com.cca.gestao.equipe.dominio.Colaborador;
import br.com.cca.gestao.equipe.infra.ColaboradorRepository;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** A guarda dos dados da equipe é obrigação trabalhista: exporta, mas não anonimiza. */
@Service
@Transactional(readOnly = true)
public class TitularesDaEquipe implements DadosPessoais {
  private final ColaboradorRepository colaboradores;
  private final Secoes secoes;

  TitularesDaEquipe(ColaboradorRepository colaboradores, Secoes secoes) {
    this.colaboradores = colaboradores;
    this.secoes = secoes;
  }

  public List<Titular> todos() {
    return colaboradores.findAll().stream()
        .filter(TitularesDaEquipe::pessoa)
        .map(TitularesDaEquipe::titular)
        .toList();
  }

  public Optional<Titular> achar(long id) {
    return colaboradores
        .findById(id)
        .filter(TitularesDaEquipe::pessoa)
        .map(TitularesDaEquipe::titular);
  }

  private static boolean pessoa(Colaborador c) {
    return c.tipo() != Colaborador.Tipo.PAINEL;
  }

  private static Titular titular(Colaborador c) {
    return new Titular(Titular.Tipo.equipe, c.id(), c.dados().nome(), "", false, false);
  }

  @Override
  public List<Secao> exportar(Titular.Tipo tipo, long id) {
    if (tipo != Titular.Tipo.equipe) return List.of();
    Colaborador.Dados d = colaboradores.findById(id).orElseThrow().dados();
    return List.of(
        new Secao(
            "cadastro",
            List.of(
                "nome",
                "cpf",
                "nascimento",
                "telefone",
                "email",
                "endereco",
                "admissao",
                "desligamento",
                "formacao"),
            List.of(
                Arrays.asList(
                    d.nome(),
                    d.cpf(),
                    d.nascimento(),
                    d.telefone(),
                    d.email(),
                    d.endereco().emLinha(),
                    d.admissao(),
                    d.desligamento(),
                    d.formacao()))),
        secoes.ler(
            "ausencias",
            "tipo inicio fim",
            "SELECT tipo, inicio, fim FROM ausencia WHERE colaborador_id = :id ORDER BY id",
            id));
  }
}
