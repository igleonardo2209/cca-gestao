import { AniversarianteTv, EventoTv, PainelTv, TelaTv } from './modelos';

/** Uma tela inteira. Lista longa vira mais de um quadro do mesmo painel. */
export type Quadro = { chave: string; pagina: number; paginas: number } & (
  | { painel: 'aniversariantes'; pessoas: AniversarianteTv[] }
  | { painel: 'avisos'; avisos: TelaTv['avisos'] }
  | { painel: 'champions' }
  | { painel: 'eventos'; eventos: EventoTv[] }
);
export const POR_QUADRO = { aniversariantes: 12, avisos: 3, eventos: 6 } as const;

const partes = <T>(l: T[], n: number): T[][] =>
  Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, (i + 1) * n));

/** Painel desligado ou sem nada para mostrar não aparece. O Champions aparece sempre. */
export function quadrosDe(d: TelaTv | null): Quadro[] {
  if (!d) return [];
  const paginar = <T, Q>(painel: PainelTv, lista: T[], n: number, monta: (p: T[]) => Q) =>
    d.ajustes[painel]
      ? partes(lista, n).map((p, i, todas) => ({
          chave: `${painel}-${i}`,
          pagina: i + 1,
          paginas: todas.length,
          ...monta(p),
        }))
      : [];
  return [
    ...paginar('aniversariantes', d.aniversariantes, POR_QUADRO.aniversariantes, (pessoas) => ({
      painel: 'aniversariantes' as const,
      pessoas,
    })),
    ...paginar('avisos', d.avisos, POR_QUADRO.avisos, (avisos) => ({
      painel: 'avisos' as const,
      avisos,
    })),
    ...paginar('champions', [d], 1, () => ({ painel: 'champions' as const })),
    ...paginar('eventos', d.eventos, POR_QUADRO.eventos, (eventos) => ({
      painel: 'eventos' as const,
      eventos,
    })),
  ];
}
