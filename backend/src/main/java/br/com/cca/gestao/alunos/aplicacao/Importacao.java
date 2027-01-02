package br.com.cca.gestao.alunos.aplicacao;

import br.com.cca.gestao.alunos.dominio.Aluno;
import br.com.cca.gestao.alunos.dominio.Parentesco;
import br.com.cca.gestao.alunos.infra.AlunoRepository;
import br.com.cca.gestao.alunos.infra.Planilha;
import br.com.cca.gestao.alunos.infra.ResponsavelRepository;
import br.com.cca.gestao.compartilhado.erro.Falha;
import br.com.cca.gestao.compartilhado.historico.Fila;
import br.com.cca.gestao.compartilhado.seguranca.UsuarioAtual;
import br.com.cca.gestao.compartilhado.valor.Contatos;
import br.com.cca.gestao.compartilhado.valor.Datas;
import br.com.cca.gestao.compartilhado.valor.Endereco;
import br.com.cca.gestao.compartilhado.valor.Texto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Cadastro de vários alunos por planilha: primeiro confere sem gravar, depois grava os bons. */
@Service
public class Importacao {
  public static final int MAX_LINHAS = 1000;
  private static final List<String> COLUNAS =
      List.of(
          "Nome completo",
          "Data de nascimento",
          "CPF",
          "Telefone",
          "E-mail",
          "Data de entrada",
          "CEP",
          "Endereço",
          "Número",
          "Bairro",
          "Cidade",
          "Estado",
          "Responsável",
          "Parentesco",
          "Telefone do responsável",
          "E-mail do responsável");
  private static final int OBRIGATORIAS = 2;
  private static final Map<String, Parentesco> PARENTESCO =
      Map.of(
          "mae", Parentesco.MAE,
          "pai", Parentesco.PAI,
          "avo", Parentesco.AVO,
          "tio", Parentesco.TIO,
          "tia", Parentesco.TIO,
          "irmao", Parentesco.IRMAO,
          "irma", Parentesco.IRMAO,
          "conjuge", Parentesco.CONJUGE,
          "tutor", Parentesco.TUTOR,
          "tutora", Parentesco.TUTOR);
  private static final Pattern DATA = Pattern.compile("(\\d{1,2})/(\\d{1,2})/(\\d{4})");

  /** Dia zero do Excel, já descontado o 29/02/1900 que ele acha que existiu. */
  private static final LocalDate EXCEL = LocalDate.of(1899, 12, 30);

  /**
   * @param numero linha na planilha, para a pessoa achar e corrigir
   * @param duplicado código de quem já existe, ou {@code planilha} se apareceu antes nela
   */
  public record Linha(
      int numero, @NotNull @Valid AlunoEnviado dados, List<String> erros, String duplicado) {
    boolean pronta() {
      return erros.isEmpty() && duplicado == null;
    }
  }

  public record Importado(String codigo, String nome) {}

  public record Resultado(List<Importado> importados, int ignorados) {}

  private final AlunoRepository alunos;
  private final ResponsavelRepository responsaveis;
  private final Alunos cadastro;
  private final Fila fila;

  Importacao(
      AlunoRepository alunos, ResponsavelRepository responsaveis, Alunos cadastro, Fila fila) {
    this.fila = fila;
    this.alunos = alunos;
    this.responsaveis = responsaveis;
    this.cadastro = cadastro;
  }

  public byte[] modelo() {
    List<String> exemplo = new ArrayList<>(Collections.nCopies(COLUNAS.size(), ""));
    exemplo.set(0, "Aluno Exemplo");
    exemplo.set(1, "15/03/2014");
    exemplo.set(12, "Responsável Exemplo");
    exemplo.set(13, "Mãe");
    exemplo.set(14, "(11) 90000-0000");
    return Planilha.escrever("Alunos", List.of(COLUNAS, exemplo));
  }

  @Transactional(readOnly = true)
  public List<Linha> conferir(byte[] arquivo) {
    return conferir(interpretar(Planilha.ler(arquivo, MAX_LINHAS + 1)));
  }

  /** Confere tudo de novo: entre a conferência e a confirmação, alguém pode ter cadastrado. */
  @Transactional
  public Resultado confirmar(List<Linha> enviadas, UsuarioAtual quem) {
    fila.entrar();
    List<Linha> boas = conferir(enviadas).stream().filter(Linha::pronta).toList();
    // Irmãos na mesma planilha, ou responsável já cadastrado: usa um cadastro só.
    Map<String, Long> conhecidos = new HashMap<>();
    responsaveis.findAllByOrderById().stream()
        .filter(r -> !r.anonimizado())
        .forEach(r -> conhecidos.putIfAbsent(chave(r.nome(), r.telefone()), r.id()));
    List<Importado> importados = new ArrayList<>();
    for (Linha l : boas) {
      AlunoEnviado e =
          l.dados.comResponsaveis(
              l.dados.responsaveis().stream()
                  .map(v ->
                      v.com(
                          conhecidos.get(chave(v.nome(), v.telefone())),
                          v.nome(),
                          v.telefone(),
                          v.email()))
                  .toList());
      Aluno a = cadastro.gravarNovo(e, "IMPORTACAO", quem);
      for (int i = 0; i < e.responsaveis().size(); i++) {
        var v = e.responsaveis().get(i);
        conhecidos.putIfAbsent(
            chave(v.nome(), v.telefone()), a.dados().responsaveis().get(i).responsavelId());
      }
      importados.add(new Importado(a.codigo(), a.nome()));
    }
    return new Resultado(importados, enviadas.size() - boas.size());
  }

  private static String chave(String nome, String telefone) {
    return Texto.semAcento(nome) + "|" + telefone;
  }

  private List<Linha> conferir(List<Linha> linhas) {
    Repetidos existentes = new Repetidos(alunos.chaves());
    Repetidos vistos = new Repetidos(new ArrayList<>());
    List<Linha> l = new ArrayList<>();
    for (Linha x : linhas) {
      AlunoEnviado d = x.dados.limpo();
      List<String> erros = new ArrayList<>(d.problemas());
      // A planilha só traz um responsável novo; outra coisa aqui não veio da conferência.
      Falha.exigir(d.responsaveis().size() <= 1 && d.generoAceito());
      Falha.exigir(
          d.responsaveis().stream().allMatch(r -> r.principal() && r.responsavelId() == null));
      var chave = Repetidos.chave(d);
      String repetido =
          existentes
              .achar(chave, null)
              .map(AlunoRepository.Chave::codigo)
              .orElse(vistos.achar(chave, null).isPresent() ? "planilha" : null);
      vistos.incluir(chave);
      l.add(new Linha(x.numero, d, erros, repetido));
    }
    return l;
  }

  /** Cabeçalho na primeira linha e colunas em qualquer ordem. */
  private static List<Linha> interpretar(List<List<Object>> celulas) {
    List<String> cabecalho =
        celulas.isEmpty()
            ? List.of()
            : celulas.getFirst().stream()
                .map(c -> Texto.semAcento(Planilha.texto(c).replaceAll("\\*$", "")))
                .toList();
    int[] posicao = COLUNAS.stream().mapToInt(c -> cabecalho.indexOf(Texto.semAcento(c))).toArray();
    List<String> faltando = new ArrayList<>();
    for (int i = 0; i < OBRIGATORIAS; i++) if (posicao[i] < 0) faltando.add(COLUNAS.get(i));
    if (!faltando.isEmpty())
      throw new Falha(400, "planilha_colunas", Map.of("colunas", String.join(", ", faltando)));
    List<Linha> l = new ArrayList<>();
    for (int i = 1; i < celulas.size(); i++) {
      List<Object> linha = celulas.get(i);
      if (linha.stream().allMatch(c -> Planilha.texto(c).isBlank())) continue;
      l.add(new Linha(i + 1, aluno(new Celulas(linha, posicao)), List.of(), null));
    }
    if (l.isEmpty()) throw new Falha(400, "planilha_vazia");
    if (l.size() > MAX_LINHAS) throw new Falha(400, "planilha_grande");
    return l;
  }

  private record Celulas(List<Object> linha, int[] posicao) {
    Object bruto(int coluna) {
      int p = posicao[coluna];
      return p < 0 || p >= linha.size() ? null : linha.get(p);
    }

    String texto(int coluna) {
      return Planilha.texto(bruto(coluna)).strip();
    }

    String texto(int coluna, int maximo) {
      String t = texto(coluna);
      return t.substring(0, Math.min(t.length(), maximo));
    }

    /** O Excel tira zeros à esquerda de CPF e CEP digitados como número. */
    String numero(int coluna, int digitos) {
      String t = Contatos.digitos(texto(coluna));
      return bruto(coluna) instanceof BigDecimal && t.length() < digitos
          ? "0".repeat(digitos - t.length()) + t
          : t;
    }

    String data(int coluna) {
      if (bruto(coluna) instanceof BigDecimal n)
        return n.signum() > 0 && n.compareTo(BigDecimal.valueOf(100_000)) < 0
            ? EXCEL.plusDays(n.longValue()).toString()
            : "invalida";
      Matcher br = DATA.matcher(texto(coluna));
      return br.matches()
          ? "%s-%02d-%02d"
              .formatted(br.group(3), Integer.parseInt(br.group(2)), Integer.parseInt(br.group(1)))
          : texto(coluna);
    }
  }

  private static AlunoEnviado aluno(Celulas c) {
    var endereco =
        new Endereco(
            // CEP comprido demais continua errado, em vez de ser cortado até parecer certo.
            c.numero(6, 8).length() > 8 ? "0" : c.numero(6, 8),
            c.texto(7),
            c.texto(8, 20),
            "",
            c.texto(9, 100),
            c.texto(10, 100),
            c.texto(11, 2).toUpperCase(Locale.ROOT));
    List<AlunoEnviado.Vinculo> responsaveis =
        c.texto(12).isEmpty()
            ? List.of()
            : List.of(
                new AlunoEnviado.Vinculo(
                    null,
                    c.texto(12),
                    c.texto(14),
                    c.texto(15),
                    PARENTESCO.getOrDefault(Texto.semAcento(c.texto(13)), Parentesco.OUTRO).name(),
                    true,
                    true));
    return new AlunoEnviado(
        c.texto(0),
        c.data(1),
        c.numero(2, 11),
        "",
        c.texto(3),
        c.texto(4),
        endereco,
        c.texto(5).isEmpty() ? Datas.hoje().toString() : c.data(5),
        "",
        responsaveis);
  }
}
