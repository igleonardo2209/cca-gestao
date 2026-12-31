import { marcarAlarme } from './alarme';
import { relogio } from './tempo';

describe('cronômetro', () => {
  it.each([
    [0, '0:00'],
    [-3, '0:00'],
    [4.2, '0:05'],
    [65, '1:05'],
    [900, '15:00'],
    [5400, '1:30:00'],
  ])('%s segundos aparecem como %s', (s, texto) => expect(relogio(s)).toBe(texto));

  it('o alarme fica marcado para o fim do tempo e pode ser cancelado', () => {
    const parada = vi.fn();
    const comecos: number[] = [];
    const param = {
      value: 0,
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    };
    const solta = vi.fn();
    const contexto = {
      currentTime: 10,
      destination: {},
      createGain: () => ({ gain: param, connect: vi.fn(), disconnect: solta }),
      createOscillator: () => ({
        frequency: param,
        connect: vi.fn(),
        start: (t: number) => comecos.push(t),
        stop: parada,
      }),
    } as unknown as BaseAudioContext;
    const cancelar = marcarAlarme(contexto, 300, 30);
    expect(comecos.every((t) => Math.abs(t - 310) < 0.1)).toBe(true);
    expect(parada).toHaveBeenCalledTimes(3);
    cancelar();
    expect(parada).toHaveBeenLastCalledWith();
    expect(solta).toHaveBeenCalled();
  });
});
