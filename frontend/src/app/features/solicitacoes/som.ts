/** Uma nota do sino: quando entra, a altura e o volume ao começar, no meio e no fim, em segundos. */
interface Nota {
  entra: number;
  frequencia: number;
  volumes: [comeco: number, meio: number];
  dura: number;
}
const FIM = 1.25;
const MEIO = 0.8;

/**
 * Som de aviso no estilo do vídeo que a escola enviou (D91): duas notas quase juntas e uma mais aguda
 * em seguida. As curtas do fim são o toque metálico da batida.
 */
const SINO: Nota[] = [
  { entra: 0, frequencia: 1661.2, volumes: [0.17, 0.034], dura: FIM },
  { entra: 0.03, frequencia: 1244.5, volumes: [0.075, 0.021], dura: FIM },
  { entra: 0.144, frequencia: 2093, volumes: [0.44, 0.021], dura: FIM - 0.1 },
  { entra: 0, frequencia: 7043, volumes: [0.16, 0], dura: 0.16 },
  { entra: 0.02, frequencia: 3787, volumes: [0.07, 0], dura: 0.12 },
  { entra: 0.144, frequencia: 6115, volumes: [0.07, 0], dura: 0.12 },
];
const SILENCIO = 0.0002;

/** Toca o sino. As notas são feitas pelo próprio navegador: não há arquivo de som para baixar. */
export function tocarSino(c: BaseAudioContext): void {
  for (const { entra, frequencia, volumes, dura } of SINO) {
    const inicio = c.currentTime + 0.02 + entra;
    const [comeco, meio] = volumes;
    const volume = c.createGain();
    volume.gain.setValueAtTime(SILENCIO, inicio);
    volume.gain.exponentialRampToValueAtTime(comeco, inicio + 0.006);
    if (meio) volume.gain.exponentialRampToValueAtTime(meio, inicio + MEIO);
    volume.gain.exponentialRampToValueAtTime(SILENCIO, inicio + dura);
    volume.connect(c.destination);
    const som = c.createOscillator();
    som.type = 'sine';
    som.frequency.value = frequencia;
    som.connect(volume);
    som.start(inicio);
    som.stop(inicio + dura);
  }
}
