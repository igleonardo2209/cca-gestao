import { AjustesTv, SEGUNDOS } from '../app/features/tv/modelos';
import { hojeIso, somarDias } from '../app/shared/formatos';
import { segundaDe } from './champions';
import type { Banco } from './dados';

const AJUSTES: AjustesTv = {
  aniversariantes: true,
  avisos: true,
  champions: true,
  eventos: true,
  segundos: SEGUNDOS.padrao,
};
/** Os critérios são os que a escola já usa na competição. */
const CRITERIOS: [string, number][] = [
  ['Presença | Conversation Club', 10],
  ['Vencedor Dinâmica | Conversation Club', 5],
  ['Apresentação | Thematic Class', 5],
];

/** Só o que é da escola; vale também para quem já usa a demonstração. */
export const tvInicial = () => ({
  tv: { ...AJUSTES },
  avisosTv: [] as Banco['avisosTv'],
  championsCriterios: CRITERIOS.map(([nome, pontos], i) => ({ id: i + 1, nome, pontos })),
  championsPontos: [] as Banco['championsPontos'],
});

/** Avisos e pontos fictícios das últimas semanas, para a demonstração ter o que mostrar. */
export function exemplosDaTv(b: Banco): void {
  const hoje = hojeIso();
  const em = new Date().toISOString();
  b.avisosTv = [
    'Conversation Club toda sexta-feira, às 18h. Participe!',
    'Conte para a secretaria se o seu telefone mudou.',
  ].map((texto, i) => ({ id: i + 1, texto, inicio: hoje, fim: '', por: 'Lívia Rocha' }));
  const ativas = b.turmas.filter((t) => t.situacao === 'ATIVA');
  for (let s = 0; s < 6; s++)
    ativas.forEach((t, i) => {
      const alunos = t.vinculos.filter((v) => !v.fim).map((v) => v.alunoId);
      for (const c of b.championsCriterios) {
        const alunoIds = alunos.filter((id) => (id * 7 + s * 3 + c.id * 5 + i) % (c.id + 2) === 0);
        if (!alunoIds.length) continue;
        b.championsPontos.push({
          id: b.championsPontos.length + 1,
          semana: segundaDe(somarDias(hoje, -7 * s)),
          turmaId: t.id,
          criterioId: c.id,
          quantidade: alunoIds.length,
          alunoIds,
          pontos: c.pontos,
          por: 'Lívia Rocha',
          em,
        });
      }
    });
}
