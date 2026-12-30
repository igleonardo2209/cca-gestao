package br.com.cca.gestao.alunos.aplicacao;

import br.com.cca.gestao.alunos.infra.AlunoRepository.Chave;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Texto;
import java.util.List;
import java.util.Optional;

/** Reconhece a mesma pessoa: pelo CPF ou, sem ele em um dos dois, por nome e nascimento. */
final class Repetidos {
  private final List<Chave> chaves;

  Repetidos(List<Chave> chaves) {
    this.chaves = chaves;
  }

  static Chave chave(AlunoEnviado a) {
    return new Chave(
        0,
        null,
        a.nome(),
        Texto.semAcento(a.nome()),
        Datas.valida(a.nascimento()) ? Datas.obrigatoria(a.nascimento()) : null,
        a.cpf());
  }

  Optional<Chave> achar(Chave nova, Long foraEste) {
    return chaves.stream()
        .filter(c -> foraEste == null || c.id() != foraEste)
        .filter(c -> mesma(c, nova))
        .findFirst();
  }

  void incluir(Chave c) {
    chaves.add(c);
  }

  private static boolean mesma(Chave a, Chave b) {
    if (!a.cpf().isEmpty() && !b.cpf().isEmpty()) return a.cpf().equals(b.cpf());
    return a.nascimento() != null
        && a.nascimento().equals(b.nascimento())
        && a.nomeBusca().equals(b.nomeBusca());
  }
}
