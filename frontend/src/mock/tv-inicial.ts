import { AjustesTv, CriterioChampions, SEGUNDOS } from '../app/features/tv/modelos';
import { hojeIso, somarDias } from '../app/shared/formatos';
import { segundaDe } from './champions';
import { encontrosDeExemplo } from './clube';
import type { Banco } from './dados';

const AJUSTES: AjustesTv = {
  aniversariantes: true,
  avisos: true,
  champions: true,
  eventos: true,
  segundos: SEGUNDOS.padrao,
};
/** Os critérios são os que a escola já usa na competição. */
const CRITERIOS: [string, number, CriterioChampions['doClube']?][] = [
  ['Presença | Conversation Club', 10, 'PRESENCA'],
  ['Vencedor Dinâmica | Conversation Club', 5, 'VENCEDOR'],
  ['Apresentação | Thematic Class', 5],
];

/** Só o que é da escola; vale também para quem já usa a demonstração. */
export const tvInicial = () => ({
  tv: { ...AJUSTES },
  avisosTv: [] as Banco['avisosTv'],
  championsCriterios: CRITERIOS.map(([nome, pontos, doClube], i): CriterioChampions => ({
    id: i + 1,
    nome,
    pontos,
    ...(doClube && { doClube }),
  })),
  championsPontos: [] as Banco['championsPontos'],
  encontros: [] as Banco['encontros'],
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
        if (c.doClube) continue;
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
  encontrosDeExemplo(b);
}

/** Quem já usava: as duas formas de pontuar do clube passam a ser dele, com o nome e o valor que têm. */
export function comClube(b: Banco): void {
  b.encontros ??= [];
  for (const [nome, pontos, doClube] of CRITERIOS) {
    if (!doClube || b.championsCriterios.some((c) => c.doClube === doClube)) continue;
    const c = b.championsCriterios.find((x) => x.nome === nome);
    if (c) c.doClube = doClube;
    else {
      const usados = [
        ...b.championsCriterios,
        ...b.championsPontos.map((p) => ({ id: p.criterioId })),
      ];
      const id = Math.max(0, ...usados.map((x) => x.id)) + 1;
      b.championsCriterios.push({ id, nome, pontos, doClube });
    }
  }
  for (const { permissoes } of Object.values(b.cargos))
    if (permissoes.includes('champions:ver') && !permissoes.includes('clube:ver'))
      permissoes.push('clube:ver', 'clube:marcar');
}
