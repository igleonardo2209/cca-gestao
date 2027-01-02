import {
  CriterioChampions,
  HistoricoChampions,
  ItemSemana,
  Periodo,
  PERIODOS,
  Placar,
  SemanaChampions,
  TurmaDaSemana,
  trimestreDe,
} from '../app/features/tv/modelos';
import { dataValida, hojeIso, somarDias } from '../app/shared/formatos';
import { proximoId } from './acessos';
import { podeVerEncontro, pontosDoClube } from './clube';
import { type Banco, permissoesDe, type UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { pontosDaThematic, temNotaNaSemana } from './thematic';
import { TurmaGravada, turmasVisiveis } from './turmas';

/** Pontos de uma turma, em um critério, em uma semana. */
export interface PontosGravados extends ItemSemana {
  id: number;
  /** Segunda-feira. */
  semana: string;
  turmaId: number;
  /** Valor do critério naquela semana: mudar depois não muda o que já foi lançado. */
  pontos: number;
  por: string;
  em: string;
  /** Só nos que vêm sozinhos: o encontro ou a Thematic Class. */
  fonte?: { origem: 'CLUBE' | 'THEMATIC'; id: number; data: string; tema: string };
}
const MAX_QUANTIDADE = 999;

export const segundaDe = (data: string): string => {
  const dia = new Date(`${data}T12:00:00Z`).getUTCDay();
  return somarDias(data, -((dia + 6) % 7));
};
/** "Lara Souza". Na TV ninguém aparece com o nome inteiro. */
export const doisNomes = (nome: string): string => {
  const partes = nome.trim().split(/\s+/);
  // "Ana de Souza": a partícula sozinha não é nome.
  const n = /^(d[aeo]s?|e)$/i.test(partes[1] ?? '') ? 3 : 2;
  return partes.slice(0, n).join(' ');
};
const professorDe = (b: Banco, t: TurmaGravada) =>
  `Teacher ${b.equipe.find((c) => c.id === t.professorId)!.nome.split(' ')[0]}`;
const ativas = (l: TurmaGravada[]) => l.filter((t) => t.situacao === 'ATIVA');

const automaticos = (b: Banco) => [...pontosDoClube(b), ...pontosDaThematic(b)];

function doPeriodo(b: Banco, turmas: TurmaGravada[], periodo: Periodo, ano: string) {
  const ids = new Set(turmas.map((t) => t.id));
  return [...b.championsPontos, ...automaticos(b)].filter(
    (p) =>
      ids.has(p.turmaId) &&
      (periodo === 'geral' || (p.semana.startsWith(ano) && trimestreDe(p.semana) === periodo)),
  );
}

export function placarDe(b: Banco, periodo: Periodo, ano = hojeIso().slice(0, 4)): Placar {
  const turmas = ativas(b.turmas);
  const pontos = doPeriodo(b, turmas, periodo, ano);
  const semanas = pontos.filter((p) => p.quantidade).map((p) => p.semana);
  const ate = semanas.sort().at(-1) ?? null;
  const soma = (l: PontosGravados[]) => l.reduce((s, p) => s + p.quantidade * p.pontos, 0);
  const lista = turmas
    .map((t) => {
      const dela = pontos.filter((p) => p.turmaId === t.id);
      return {
        id: t.id,
        nome: t.nome,
        emoji: t.emoji,
        professor: professorDe(b, t),
        pontos: soma(dela),
        semana: soma(dela.filter((p) => p.semana === ate)),
      };
    })
    .sort((x, y) => y.pontos - x.pontos || x.nome.localeCompare(y.nome, 'pt-BR'));
  const pessoas = turmas.flatMap((t) => {
    const total = new Map<number, number>();
    for (const p of pontos)
      if (p.turmaId === t.id)
        for (const id of p.alunoIds) total.set(id, (total.get(id) ?? 0) + p.pontos);
    return [...total].flatMap(([id, n]) => {
      const a = b.alunos.find((x) => x.id === id)!;
      return a.anonimizado
        ? []
        : [{ nome: doisNomes(a.nome), turma: t.nome, emoji: t.emoji, pontos: n }];
    });
  });
  return {
    ate,
    turmas: lista.map((t) => ({
      ...t,
      posicao: 1 + lista.filter((x) => x.pontos > t.pontos).length,
    })),
    pessoas: pessoas.sort((x, y) => y.pontos - x.pontos || x.nome.localeCompare(y.nome, 'pt-BR')),
  };
}
export const placares = (b: Banco): Record<Periodo, Placar> =>
  Object.fromEntries(PERIODOS.map((p) => [p, placarDe(b, p)])) as Record<Periodo, Placar>;

/** De onde veio cada ponto, de todas as turmas, para qualquer cargo. Do mais novo para o mais antigo. */
function historicoDe(b: Banco, periodo: Periodo, u: UsuarioSimulado): HistoricoChampions {
  const turmas = ativas(b.turmas);
  const pontos = doPeriodo(b, turmas, periodo, hojeIso().slice(0, 4)).filter((p) => p.quantidade);
  // Todos veem os pontos; abrir a Thematic Class é só de quem acompanha a turma.
  const abreThematic = new Set(
    permissoesDe(b, u)['thematic:ver'] ? turmasVisiveis(b, u).map((t) => t.id) : [],
  );
  const rota = ({ fonte, turmaId }: PontosGravados) => {
    if (!fonte) return null;
    if (fonte.origem === 'THEMATIC')
      return abreThematic.has(turmaId) ? `/thematic-class/${fonte.id}` : null;
    return podeVerEncontro(b, u, fonte.id) ? `/conversation-club/${fonte.id}` : null;
  };
  const nomes = new Map(b.alunos.map((a) => [a.id, a.nome]));
  return {
    turmas: turmas
      .map(({ id, nome, emoji }) => ({
        ...{ id, nome, emoji },
        pontos: pontos
          .filter((p) => p.turmaId === id)
          .reduce((s, p) => s + p.quantidade * p.pontos, 0),
      }))
      .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR')),
    itens: pontos
      .map((p) => {
        const t = turmas.find((x) => x.id === p.turmaId)!;
        const criterio = b.championsCriterios.find((c) => c.id === p.criterioId);
        return {
          data: p.fonte?.data ?? p.semana,
          ...{ turmaId: t.id, turma: t.nome, emoji: t.emoji, criterioId: p.criterioId },
          criterio: criterio?.nome ?? '',
          tipo: criterio?.origem ?? null,
          origem: p.fonte?.origem ?? ('A_MAO' as const),
          tema: p.fonte?.tema ?? '',
          por: p.fonte ? '' : p.por,
          rota: rota(p),
          alunos: p.alunoIds
            .map((id) => nomes.get(id)!)
            .sort((x, y) => x.localeCompare(y, 'pt-BR')),
          ...{ quantidade: p.quantidade, cada: p.pontos, total: p.quantidade * p.pontos },
        };
      })
      .sort((x, y) => y.data.localeCompare(x.data) || x.turma.localeCompare(y.turma, 'pt-BR')),
  };
}

function conferirSemana(data: string): string {
  exigirValido(dataValida(data) && data <= hojeIso());
  return segundaDe(data);
}
const daSemana = (b: Banco, semana: string, turmaId: number) =>
  b.championsPontos.filter((p) => p.semana === semana && p.turmaId === turmaId);

function semanaDe(b: Banco, semana: string, u: UsuarioSimulado): SemanaChampions {
  const daqui = automaticos(b).filter((p) => p.semana === semana);
  return {
    semana,
    criterios: b.championsCriterios,
    placar: placarDe(b, trimestreDe(hojeIso())),
    turmas: ativas(turmasVisiveis(b, u))
      .map((t): TurmaDaSemana => {
        const itens = daSemana(b, semana, t.id);
        const marcados = new Set(itens.flatMap((i) => i.alunoIds));
        return {
          id: t.id,
          nome: t.nome,
          emoji: t.emoji,
          professor: professorDe(b, t),
          // Quem pontuou e depois saiu da turma continua marcado naquela semana.
          alunos: b.alunos
            .filter(
              (a) => marcados.has(a.id) || t.vinculos.some((v) => v.alunoId === a.id && !v.fim),
            )
            .map(({ id, nome }) => ({ id, nome }))
            .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR')),
          itens: itens.map(({ criterioId, quantidade, alunoIds, pontos }) => ({
            criterioId,
            quantidade,
            alunoIds,
            pontos,
          })),
          automaticos: b.championsCriterios.flatMap(({ id: criterioId, origem }) => {
            const l = daqui.filter((p) => p.turmaId === t.id && p.criterioId === criterioId);
            const automatico = origem === 'THEMATIC' ? temNotaNaSemana(b, t, semana) : !!origem;
            if (!automatico && !l.length) return [];
            return [
              {
                criterioId,
                quantidade: l.reduce((s, p) => s + p.quantidade, 0),
                pontos: l.reduce((s, p) => s + p.quantidade * p.pontos, 0),
              },
            ];
          }),
        };
      })
      .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR')),
  };
}

const erroDaOrigem = (c: CriterioChampions) =>
  c.origem === 'THEMATIC' ? 'pontos_da_thematic' : 'pontos_do_clube';

/** Grava a semana inteira da turma: lançar de novo corrige, não soma outra vez. */
function lancar(
  b: Banco,
  semana: string,
  turmaId: number,
  itens: ItemSemana[],
  u: UsuarioSimulado,
) {
  const turma = semanaDe(b, semana, u).turmas.find((t) => t.id === turmaId);
  if (!turma) throw new Falha(404, 'nao_encontrado');
  exigirValido(Array.isArray(itens));
  for (const i of itens) {
    const criterio = b.championsCriterios.find((c) => c.id === i.criterioId);
    const alunoIds = [...new Set(i.alunoIds)];
    exigirValido(criterio && alunoIds.every((id) => turma.alunos.some((a) => a.id === id)));
    const quantidade = alunoIds.length || i.quantidade;
    exigirValido(Number.isInteger(quantidade) && quantidade >= 0 && quantidade <= MAX_QUANTIDADE);
    const atual = daSemana(b, semana, turmaId).find((p) => p.criterioId === i.criterioId);
    // À mão, só turma sem aluno cadastrado, ou para diminuir o que foi lançado antes da lista existir.
    const automatico = turma.automaticos.some((x) => x.criterioId === criterio.id);
    if (automatico && turma.alunos.length && quantidade > (atual?.quantidade ?? 0))
      throw new Falha(409, erroDaOrigem(criterio));
    if (!quantidade) {
      b.championsPontos = b.championsPontos.filter((p) => p !== atual);
      continue;
    }
    const novo = { quantidade, alunoIds, por: u.nome, em: new Date().toISOString() };
    if (atual) Object.assign(atual, novo);
    else
      b.championsPontos.push({
        id: proximoId(b.championsPontos),
        semana,
        turmaId,
        criterioId: criterio.id,
        pontos: criterio.pontos,
        ...novo,
      });
  }
}

function conferirCriterio(d: Omit<CriterioChampions, 'id'>) {
  const nome = d.nome.trim();
  exigirValido(nome && nome.length <= 60);
  exigirValido(Number.isInteger(d.pontos) && d.pontos >= 1 && d.pontos <= 1000);
  return { nome, pontos: d.pontos };
}

/** Devolve `undefined` quando a chamada não é deste módulo. */
export function rotasChampions(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const semana = /^\/api\/champions\/semanas\/(\d{4}-\d\d-\d\d)(?:\/turmas\/(\d+))?$/.exec(url);
  if (semana) {
    exigir(metodo === 'GET' ? 'champions:ver' : 'champions:lancar');
    const segunda = conferirSemana(semana[1]);
    if (metodo === 'PUT' && semana[2])
      lancar(b, segunda, Number(semana[2]), (corpo as { itens: ItemSemana[] }).itens, u);
    else if (metodo !== 'GET' || semana[2]) return undefined;
    return semanaDe(b, segunda, u);
  }
  const historico = /^\/api\/champions\/historico\/([1-4]|geral)$/.exec(url);
  if (historico && metodo === 'GET') {
    exigir('champions:ver');
    return historicoDe(b, historico[1] as Periodo, u);
  }
  const criterio = /^\/api\/champions\/criterios(?:\/(\d+))?$/.exec(url);
  if (!criterio) return undefined;
  exigir('champions:editar');
  if (metodo === 'POST' && !criterio[1]) {
    const dados = conferirCriterio(corpo as CriterioChampions);
    // O número de um critério removido não volta: os pontos antigos ainda apontam para ele.
    const usados = [
      ...b.championsCriterios.map((c) => c.id),
      ...b.championsPontos.map((p) => p.criterioId),
    ];
    b.championsCriterios.push({ id: Math.max(0, ...usados) + 1, ...dados });
    return b.championsCriterios;
  }
  const c = b.championsCriterios.find((x) => x.id === Number(criterio[1]));
  if (!c) throw new Falha(404, 'nao_encontrado');
  if (metodo === 'PUT') Object.assign(c, conferirCriterio(corpo as CriterioChampions));
  else if (metodo === 'DELETE' && c.origem) throw new Falha(409, erroDaOrigem(c));
  else if (metodo === 'DELETE') b.championsCriterios = b.championsCriterios.filter((x) => x !== c);
  else return undefined;
  return b.championsCriterios;
}
