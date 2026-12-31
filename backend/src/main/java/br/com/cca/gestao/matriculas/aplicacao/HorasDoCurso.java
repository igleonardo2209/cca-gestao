package br.com.cca.gestao.matriculas.aplicacao;

import br.com.cca.gestao.configuracao.aplicacao.Configuracoes;
import br.com.cca.gestao.matriculas.infra.ContratosNoBanco;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** A carga horária que o certificado atesta é a combinada no contrato (D132). */
@Service
@Transactional(readOnly = true)
public class HorasDoCurso {
  private final ContratosNoBanco contratos;
  private final Configuracoes configuracoes;

  HorasDoCurso(ContratosNoBanco contratos, Configuracoes configuracoes) {
    this.contratos = contratos;
    this.configuracoes = configuracoes;
  }

  /** Do contrato do aluno. Sem contrato no sistema, do modelo da coleção do livro. */
  public Optional<Integer> de(long alunoId, String idioma, String livro, int ano) {
    return contratos
        .horas(alunoId, idioma, livro, ano)
        .or(() ->
            contratos
                .colecao(idioma, livro)
                .flatMap(c -> RedatorDeContratos.modelo(configuracoes.contrato(), c))
                .map(m -> m.condicoes().cargaHoraria()));
  }
}
