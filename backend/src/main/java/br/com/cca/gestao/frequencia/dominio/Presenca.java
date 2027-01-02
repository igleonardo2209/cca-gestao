package br.com.cca.gestao.frequencia.dominio;

import br.com.cca.gestao.compartilhado.erro.Falha;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;

/** Como o aluno ficou na chamada. */
@Embeddable
public record Presenca(@Enumerated(EnumType.STRING) Situacao situacao, String justificativa) {
  public enum Situacao {
    PRESENTE,
    AUSENTE,
    JUSTIFICADO
  }

  /** Só a falta justificada guarda texto, e nela ele é obrigatório. */
  public Presenca {
    justificativa = situacao == Situacao.JUSTIFICADO ? justificativa.strip() : "";
    Falha.exigir(situacao != Situacao.JUSTIFICADO || !justificativa.isEmpty());
  }
}
