/** Três toques e uma pausa, até alguém parar. */
const TOQUES = [0, 0.22, 0.44];
const DURA = 0.16;
const CICLO = 1.2;
/** Sem ninguém por perto, o alarme para sozinho. */
export const SEGUNDOS_DE_ALARME = 30;
const SILENCIO = 0.0002;

/**
 * Deixa o alarme marcado no áudio do navegador para daqui a `segundos`. Marcado assim ele toca na
 * hora certa mesmo com outra aba na frente, quando o navegador atrasa os relógios da página.
 * É mais forte e diferente do sino das solicitações. Devolve como cancelar.
 */
export function marcarAlarme(
  c: BaseAudioContext,
  segundos: number,
  duracao = SEGUNDOS_DE_ALARME,
): () => void {
  const saida = c.createGain();
  saida.connect(c.destination);
  const base = c.currentTime + Math.max(0, segundos) + 0.02;
  // Um som contínuo por altura; o volume abre e fecha a cada toque.
  const sons = [
    [988, 0.42],
    [1976, 0.2],
    [2964, 0.1],
  ].map(([altura, forca]) => {
    const volume = c.createGain();
    volume.gain.setValueAtTime(SILENCIO, c.currentTime);
    for (let t = 0; t < duracao; t += CICLO)
      for (const toque of TOQUES) {
        const em = base + t + toque;
        volume.gain.setValueAtTime(SILENCIO, em);
        volume.gain.exponentialRampToValueAtTime(forca, em + 0.01);
        volume.gain.setValueAtTime(forca, em + DURA - 0.04);
        volume.gain.exponentialRampToValueAtTime(SILENCIO, em + DURA);
      }
    volume.connect(saida);
    const som = c.createOscillator();
    som.frequency.value = altura;
    som.connect(volume);
    som.start(base);
    som.stop(base + duracao);
    return som;
  });
  return () => {
    sons.forEach((s) => s.stop());
    saida.disconnect();
  };
}
