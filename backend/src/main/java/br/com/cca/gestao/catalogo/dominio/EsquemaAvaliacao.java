package br.com.cca.gestao.catalogo.dominio;

import br.com.cca.gestao.compartilhado.auditoria.ForaDaAuditoria;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderBy;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;

/**
 * Uma versão gravada da {@link Avaliacao} de um livro. Só a situação muda: quem está no meio de um
 * livro não tem as regras trocadas.
 */
@Entity
@Table(name = "esquema_avaliacao")
@ForaDaAuditoria("a mudança é registrada no livro")
public class EsquemaAvaliacao {
  public enum Situacao {
    RASCUNHO,
    ATIVO,
    SUBSTITUIDO
  }

  @Embeddable
  record Linha(
      String nome, BigDecimal pontos, BigDecimal minimo, boolean livre, boolean tarefas) {}

  @Embeddable
  record Celula(int prova, int criterio, BigDecimal pontos, BigDecimal minimo) {}

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private long livroId;
  private int versao;

  @Enumerated(EnumType.STRING)
  private Situacao situacao;

  private Integer unidades;
  private Integer unidadesPorProva;
  private BigDecimal mediaMinima;

  @ElementCollection
  @CollectionTable(name = "criterio", joinColumns = @JoinColumn(name = "esquema_id"))
  @OrderColumn(name = "ordem")
  @Fetch(FetchMode.SUBSELECT)
  private List<Linha> criterios = new ArrayList<>();

  @ElementCollection
  @CollectionTable(name = "criterio_prova", joinColumns = @JoinColumn(name = "esquema_id"))
  @OrderBy("prova, criterio")
  @Fetch(FetchMode.SUBSELECT)
  private List<Celula> porProva = new ArrayList<>();

  protected EsquemaAvaliacao() {}

  public EsquemaAvaliacao(long livroId, int versao, Situacao situacao, Avaliacao a) {
    this.livroId = livroId;
    this.versao = versao;
    this.situacao = situacao;
    unidades = a.unidades();
    unidadesPorProva = a.unidadesPorProva();
    mediaMinima = a.mediaMinima();
    for (var c : a.criterios())
      criterios.add(new Linha(c.nome(), c.pontos(), c.minimo(), c.livre(), c.tarefas()));
    if (a.porProva() == null) return;
    for (int p = 0; p < a.porProva().size(); p++)
      for (int c = 0; c < criterios.size(); c++) {
        var v = a.porProva().get(p).get(c);
        porProva.add(new Celula(p, c, v.pontos(), v.minimo()));
      }
  }

  public void substituir() {
    situacao = Situacao.SUBSTITUIDO;
  }

  public Avaliacao avaliacao() {
    List<List<Avaliacao.Valor>> valores = null;
    if (!porProva.isEmpty()) {
      valores = new ArrayList<>();
      for (Celula c : porProva) {
        if (c.prova == valores.size()) valores.add(new ArrayList<>());
        valores.get(c.prova).add(new Avaliacao.Valor(c.pontos, c.minimo));
      }
    }
    return new Avaliacao(
        unidades,
        unidadesPorProva,
        mediaMinima,
        criterios.stream()
            .map(c -> new Avaliacao.Criterio(c.nome, c.pontos, c.minimo, c.livre, c.tarefas))
            .toList(),
        valores);
  }

  public Long id() {
    return id;
  }

  public long livroId() {
    return livroId;
  }

  public int versao() {
    return versao;
  }

  public Situacao situacao() {
    return situacao;
  }
}
