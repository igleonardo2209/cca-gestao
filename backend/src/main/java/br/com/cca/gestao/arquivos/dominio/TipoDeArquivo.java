package br.com.cca.gestao.arquivos.dominio;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Predicate;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** Os formatos aceitos nos anexos. Renomear um programa para .pdf não o faz passar. */
public final class TipoDeArquivo {
  private static final byte[] JPG = HexFormat.of().parseHex("ffd8ff");
  private static final byte[] PNG = HexFormat.of().parseHex("89504e470d0a1a0a");
  private static final byte[] ZIP = HexFormat.of().parseHex("504b0304");
  private static final int COMECO_DO_PDF = 1024;
  private static final int MAX_ITENS = 5_000;

  /** Um arquivo de poucos quilobytes pode crescer para gigabytes ao abrir. */
  private static final long MAX_ABERTO = 200L * 1024 * 1024;

  private static final Map<String, Predicate<byte[]>> CONFERE =
      Map.of(
          "pdf", TipoDeArquivo::pdf,
          "jpg", b -> comeca(b, JPG),
          "jpeg", b -> comeca(b, JPG),
          "png", b -> comeca(b, PNG),
          "docx", b -> office(b, "word/"),
          "xlsx", b -> office(b, "xl/"),
          "pptx", b -> office(b, "ppt/"));

  private TipoDeArquivo() {}

  private static Optional<Predicate<byte[]>> formato(String nome) {
    String extensao = nome.substring(nome.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
    return Optional.ofNullable(CONFERE.get(extensao));
  }

  public static boolean aceito(String nome) {
    return nome.contains(".") && formato(nome).isPresent();
  }

  /** O conteúdo é mesmo do formato que a extensão diz? */
  public static boolean confere(String nome, byte[] conteudo) {
    return formato(nome).filter(f -> f.test(conteudo)).isPresent();
  }

  private static boolean comeca(byte[] b, byte[] com) {
    return b.length > com.length && Arrays.equals(b, 0, com.length, com, 0, com.length);
  }

  private static boolean pdf(byte[] b) {
    return new String(b, 0, Math.min(b.length, COMECO_DO_PDF), StandardCharsets.ISO_8859_1)
        .contains("%PDF-");
  }

  /** Os do Office são pacotes ZIP: a pasta de dentro diz qual é. Com macro, não entra. */
  private static boolean office(byte[] b, String pasta) {
    if (!comeca(b, ZIP)) return false;
    Set<String> nomes = new HashSet<>();
    byte[] buffer = new byte[8192];
    long aberto = 0;
    try (ZipInputStream z = new ZipInputStream(new ByteArrayInputStream(b))) {
      for (ZipEntry e = z.getNextEntry(); e != null; e = z.getNextEntry()) {
        String nome = e.getName().toLowerCase(Locale.ROOT);
        if (nome.contains("vbaproject") || !nomes.add(nome) || nomes.size() > MAX_ITENS)
          return false;
        for (int n = z.read(buffer); n > 0; n = z.read(buffer)) {
          aberto += n;
          if (aberto > MAX_ABERTO) return false;
        }
      }
    } catch (IOException | IllegalArgumentException e) {
      return false;
    }
    return nomes.contains("[content_types].xml")
        && nomes.stream().anyMatch(n -> n.startsWith(pasta));
  }
}
