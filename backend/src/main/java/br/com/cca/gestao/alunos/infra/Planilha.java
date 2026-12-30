package br.com.cca.gestao.alunos.infra;

import br.com.cca.gestao.compartilhado.erro.Falha;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.stream.Stream;
import org.apache.commons.compress.archivers.zip.ZipArchiveEntry;
import org.apache.commons.compress.archivers.zip.ZipFile;
import org.apache.commons.compress.utils.SeekableInMemoryByteChannel;
import org.dhatim.fastexcel.Workbook;
import org.dhatim.fastexcel.Worksheet;
import org.dhatim.fastexcel.reader.Cell;
import org.dhatim.fastexcel.reader.CellType;
import org.dhatim.fastexcel.reader.ReadableWorkbook;
import org.dhatim.fastexcel.reader.Row;

/** Lê e escreve planilhas do Excel. Número continua número; o resto vira texto. */
public final class Planilha {
  private static final int MAX_BYTES = 2 * 1024 * 1024;

  /** Arquivo compactado que explode ao abrir é recusado antes de ser lido. */
  private static final long MAX_ABERTA = 40L * 1024 * 1024;

  private static final int MAX_CELULA = 200;
  private static final int MAX_COLUNAS = 60;

  private Planilha() {}

  /**
   * @param maximo linhas lidas no máximo; passar disto é recusado
   * @return por linha, da primeira em diante; {@code null} em célula vazia
   */
  public static List<List<Object>> ler(byte[] arquivo, int maximo) {
    if (arquivo.length > MAX_BYTES) throw new Falha(400, "planilha_grande");
    try {
      conferirTamanhoAberta(arquivo);
      try (ReadableWorkbook livro = new ReadableWorkbook(new ByteArrayInputStream(arquivo));
          Stream<Row> linhas = livro.getFirstSheet().openStream()) {
        List<List<Object>> l = new ArrayList<>();
        for (Row r : (Iterable<Row>) linhas::iterator) {
          // Linha vazia no meio não vem no arquivo, mas conta na numeração que a pessoa vê.
          if (r.getRowNum() > maximo * 2) throw new Falha(400, "planilha_grande");
          while (l.size() < r.getRowNum() - 1) l.add(List.of());
          l.add(celulas(r));
        }
        return l;
      }
    } catch (Falha f) {
      throw f;
    } catch (IOException | RuntimeException e) {
      throw new Falha(400, "planilha_ilegivel");
    }
  }

  private static void conferirTamanhoAberta(byte[] arquivo) throws IOException {
    long total = 0;
    byte[] pedaco = new byte[8192];
    // Conta o que sai de verdade: o tamanho escrito no arquivo pode mentir.
    try (ZipFile z =
        ZipFile.builder().setSeekableByteChannel(new SeekableInMemoryByteChannel(arquivo)).get()) {
      for (ZipArchiveEntry e : Collections.list(z.getEntries()))
        try (InputStream entrada = z.getInputStream(e)) {
          for (int n = entrada.read(pedaco); n > 0; n = entrada.read(pedaco)) {
            total += n;
            if (total > MAX_ABERTA) throw new Falha(400, "planilha_grande");
          }
        }
    }
  }

  private static List<Object> celulas(Row r) {
    List<Object> l = new ArrayList<>();
    for (int i = 0; i < Math.min(r.getCellCount(), MAX_COLUNAS); i++) {
      Cell c = r.getCell(i);
      if (c == null || c.getType() == CellType.EMPTY) l.add(null);
      else if (c.getType() == CellType.NUMBER) l.add(c.asNumber());
      else {
        String t = c.getText().strip();
        l.add(t.substring(0, Math.min(t.length(), MAX_CELULA)));
      }
    }
    return l;
  }

  /** A primeira linha é o cabeçalho, em negrito. */
  public static byte[] escrever(String aba, List<List<String>> linhas) {
    ByteArrayOutputStream saida = new ByteArrayOutputStream();
    try (Workbook livro = new Workbook(saida, "CCA", "1.0")) {
      Worksheet folha = livro.newWorksheet(aba);
      for (int i = 0; i < linhas.size(); i++)
        for (int j = 0; j < linhas.get(i).size(); j++) folha.value(i, j, linhas.get(i).get(j));
      for (int j = 0; j < linhas.getFirst().size(); j++) {
        folha.style(0, j).bold().set();
        folha.width(j, Math.max(14, linhas.getFirst().get(j).length() + 3));
      }
    } catch (IOException e) {
      throw new IllegalStateException(e);
    }
    return saida.toByteArray();
  }

  /** Número sem notação científica nem zeros depois da vírgula. */
  public static String texto(Object celula) {
    if (celula == null) return "";
    return celula instanceof BigDecimal n
        ? n.stripTrailingZeros().toPlainString()
        : celula.toString();
  }
}
