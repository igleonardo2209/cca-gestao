import { AjustesTv, CriterioChampions, SEGUNDOS } from '../app/features/tv/modelos';
import { hojeIso, somarDias } from '../app/shared/formatos';
import { segundaDe } from './champions';
import { encontrosDeExemplo } from './clube';
import type { Banco } from './dados';
import { valorDaApresentacao } from './thematic';

const AJUSTES: AjustesTv = {
  aniversariantes: true,
  avisos: true,
  champions: true,
  eventos: true,
  idade: true,
  segundos: SEGUNDOS.padrao,
};
/** Os critérios são os que a escola já usa na competição. */
const CRITERIOS: [string, number, CriterioChampions['origem']?][] = [
  ['Presença | Conversation Club', 10, 'PRESENCA'],
  ['Vencedor Dinâmica | Conversation Club', 5, 'VENCEDOR'],
  ['Apresentação | Thematic Class', 5, 'THEMATIC'],
];

/** Só o que é da escola; vale também para quem já usa a demonstração. */
export const tvInicial = () => ({
  tv: { ...AJUSTES },
  avisosTv: [] as Banco['avisosTv'],
  championsCriterios: CRITERIOS.map(([nome, pontos, origem], i): CriterioChampions => ({
    id: i + 1,
    nome,
    pontos,
    ...(origem && { origem }),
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
        // A apresentação fica como lançada à mão, de antes de vir da nota.
        if (c.origem && c.origem !== 'THEMATIC') continue;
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

/** Quem já usava: as formas de pontuar que passaram a ser automáticas mantêm o nome e o valor que têm. */
function comOrigens(b: Banco): void {
  for (const c of b.championsCriterios as (CriterioChampions & {
    doClube?: CriterioChampions['origem'];
  })[]) {
    if (c.doClube) c.origem = c.doClube;
    delete c.doClube;
  }
  for (const [nome, pontos, origem] of CRITERIOS) {
    if (!origem || b.championsCriterios.some((c) => c.origem === origem)) continue;
    const livres = b.championsCriterios.filter((c) => !c.origem);
    const c =
      livres.find((x) => x.nome === nome) ??
      livres.find((x) => origem === 'THEMATIC' && /thematic/i.test(x.nome));
    if (c) c.origem = origem;
    else {
      const usados = [
        ...b.championsCriterios,
        ...b.championsPontos.map((p) => ({ id: p.criterioId })),
      ];
      const id = Math.max(0, ...usados.map((x) => x.id)) + 1;
      b.championsCriterios.push({ id, nome, pontos, origem });
    }
  }
}
export function comClube(b: Banco): void {
  b.encontros ??= [];
  comOrigens(b);
  for (const { permissoes } of Object.values(b.cargos))
    if (permissoes.includes('champions:ver') && !permissoes.includes('clube:ver'))
      permissoes.push('clube:ver', 'clube:marcar');
}
export function comPontosDaThematic(b: Banco): void {
  comOrigens(b);
  for (const x of b.thematics) if (x.notas.length) x.pontos ??= valorDaApresentacao(b);
}
