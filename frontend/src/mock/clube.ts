import {
  AlunoDoClube,
  DadosEncontro,
  Encontro,
  EncontroDoProfessor,
  FolhaEncontro,
  IdaAoClube,
  MAX_TEMA,
  PainelClube,
  PontosDoClube,
} from '../app/features/clube/modelos';
import { dataValida, hojeIso, somarDias } from '../app/shared/formatos';
import { proximoId } from './acessos';
import { PontosGravados, segundaDe } from './champions';
import { Banco, permissoesDe, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { alunosVisiveis } from './turmas';

export interface EncontroGravado extends DadosEncontro {
  id: number;
  /** A turma fica guardada: quem muda de turma depois não leva os pontos junto. */
  presentes: { alunoId: number; turmaId: number }[];
  vencedores: number[];
  /** Valores do dia em que a presença foi salva; `null` enquanto ela não foi. */
  pontos: PontosDoClube | null;
  por: string;
  em: string;
}
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

const criterioDe = (b: Banco, qual: 'PRESENCA' | 'VENCEDOR') =>
  b.championsCriterios.find((c) => c.origem === qual)!;
const valores = (b: Banco): PontosDoClube => ({
  presenca: criterioDe(b, 'PRESENCA').pontos,
  vencedor: criterioDe(b, 'VENCEDOR').pontos,
});

/** Calculados a cada leitura: corrigir ou apagar o encontro já corrige o Champions. */
export function pontosDoClube(b: Banco): PontosGravados[] {
  return b.encontros.flatMap((e) => {
    if (!e.pontos) return [];
    const { presenca, vencedor } = e.pontos;
    return [...new Set(e.presentes.map((p) => p.turmaId))].flatMap((turmaId) => {
      const daTurma = e.presentes.filter((p) => p.turmaId === turmaId).map((p) => p.alunoId);
      const linha = (qual: 'PRESENCA' | 'VENCEDOR', pontos: number, alunoIds: number[]) => ({
        id: 0,
        semana: segundaDe(e.data),
        turmaId,
        criterioId: criterioDe(b, qual).id,
        quantidade: alunoIds.length,
        alunoIds,
        pontos,
        por: e.por,
        em: e.em,
        fonte: { origem: 'CLUBE' as const, id: e.id, data: e.data, tema: e.tema },
      });
      const venceram = daTurma.filter((id) => e.vencedores.includes(id));
      return [
        linha('PRESENCA', presenca, daTurma),
        ...(venceram.length ? [linha('VENCEDOR', vencedor, venceram)] : []),
      ];
    });
  });
}

/** Com alcance só das próprias turmas, a pessoa vê e marca os encontros que ela dá. */
const alcanca = (
  b: Banco,
  u: UsuarioSimulado,
  acao: 'ver' | 'marcar',
  e: Pick<DadosEncontro, 'professorId'>,
) => {
  const alcance = permissoesDe(b, u)[`clube:${acao}`];
  return alcance === 'TODOS' || (!!alcance && e.professorId === u.colaboradorId);
};

export const podeVerEncontro = (b: Banco, u: UsuarioSimulado, id: number): boolean =>
  alcanca(
    b,
    u,
    'ver',
    b.encontros.find((e) => e.id === id)!,
  );

function ler(b: Banco, e: EncontroGravado, u: UsuarioSimulado): Encontro {
  const podeMudar = alcanca(b, u, 'marcar', e);
  const { id, data, inicio, fim, tema, idioma, professorId } = e;
  return {
    ...{ id, data, inicio, fim, tema, idioma, professorId },
    professor: b.equipe.find((c) => c.id === professorId)!.nome,
    registrado: !!e.pontos,
    presentes: e.presentes.length,
    podeMudar,
    podeRegistrar: podeMudar && data <= hojeIso(),
  };
}

/** Os que este professor dá: de hoje em diante, e os dos últimos dias que ficaram sem presença. */
export function encontrosDoProfessor(
  b: Banco,
  u: UsuarioSimulado,
  hora: string,
  dias: number,
): EncontroDoProfessor[] {
  const hoje = hojeIso();
  return b.encontros
    .filter((e) => e.professorId === u.colaboradorId && alcanca(b, u, 'ver', e))
    .filter((e) => e.data >= hoje || (!e.pontos && e.data >= somarDias(hoje, -dias)))
    .map((e) => ({
      ...ler(b, e, u),
      agora: e.data === hoje && e.inicio <= hora && hora < e.fim,
      pendente: !e.pontos && (e.data < hoje || (e.data === hoje && e.fim <= hora)),
    }))
    .sort((x, y) => (x.data + x.inicio).localeCompare(y.data + y.inicio));
}

function painel(b: Banco, u: UsuarioSimulado): PainelClube {
  const hoje = hojeIso();
  const lista = b.encontros
    .filter((e) => alcanca(b, u, 'ver', e))
    .map((e) => ler(b, e, u))
    .sort((x, y) => (x.data + x.inicio).localeCompare(y.data + y.inicio));
  const podeMarcar = 'clube:marcar' in permissoesDe(b, u);
  return {
    podeMarcar,
    professores: b.equipe
      .filter(
        (c) =>
          podeMarcar &&
          c.tipo === 'professores' &&
          c.ativo &&
          alcanca(b, u, 'marcar', { professorId: c.id }),
      )
      .map(({ id, nome, idiomas }) => ({ id, nome, idiomas }))
      .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR')),
    proximos: lista.filter((e) => e.data > hoje),
    passados: lista.filter((e) => e.data <= hoje).reverse(),
  };
}

function conferir(
  b: Banco,
  d: DadosEncontro,
  u: UsuarioSimulado,
  atual: EncontroGravado | null,
): DadosEncontro {
  const { data, inicio, fim, idioma, professorId } = d;
  const tema = d.tema.trim();
  const professor = b.equipe.find((c) => c.id === professorId && c.tipo === 'professores');
  exigirValido(
    dataValida(data) &&
      HORA.test(inicio) &&
      HORA.test(fim) &&
      fim > inicio &&
      tema.length <= MAX_TEMA &&
      professor?.idiomas.includes(idioma) &&
      (professor.ativo || professorId === atual?.professorId),
  );
  if (!alcanca(b, u, 'marcar', d)) throw new Falha(403, 'sem_permissao');
  // Com a presença salva, os alunos são daquele idioma e os pontos já estão no Champions.
  if (atual?.pontos && (idioma !== atual.idioma || data > hojeIso()))
    throw new Falha(409, 'encontro_com_presenca');
  const repetido = b.encontros.some(
    (e) =>
      e !== atual &&
      e.data === data &&
      e.professorId === professorId &&
      e.inicio < fim &&
      inicio < e.fim,
  );
  if (repetido) throw new Falha(409, 'encontro_repetido');
  return { data, inicio, fim, tema, idioma, professorId };
}

/**
 * Quem pode ser marcado: os alunos de todas as turmas ativas e quem já está no encontro.
 * Quem estuda dois idiomas pontua para a turma do idioma do encontro.
 */
function alunosDo(b: Banco, e: EncontroGravado): AlunoDoClube[] {
  const lugares = new Map(e.presentes.map((p) => [p.alunoId, p.turmaId]));
  const ativas = b.turmas.filter((t) => t.situacao === 'ATIVA');
  for (const doIdioma of [true, false])
    for (const t of ativas)
      if ((t.idioma === e.idioma) === doIdioma)
        for (const v of t.vinculos)
          if (!v.fim && !lugares.has(v.alunoId)) lugares.set(v.alunoId, t.id);
  return [...lugares]
    .map(([id, turmaId]) => {
      const t = b.turmas.find((x) => x.id === turmaId)!;
      const { nome } = b.alunos.find((a) => a.id === id)!;
      return { id, nome, turmaId, turma: t.nome, emoji: t.emoji };
    })
    .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
}

function folha(b: Banco, e: EncontroGravado, u: UsuarioSimulado): FolhaEncontro {
  const alunos = alunosDo(b, e);
  return {
    encontro: ler(b, e, u),
    alunos,
    presentes: e.presentes.map(({ alunoId }) => ({
      ...alunos.find((a) => a.id === alunoId)!,
      venceu: e.vencedores.includes(alunoId),
    })),
    semAlunos: b.turmas.filter((t) => t.situacao === 'ATIVA' && t.vinculos.every((v) => v.fim))
      .length,
    pontos: e.pontos ?? valores(b),
  };
}

/** Um aluno por vez: duas pessoas podem marcar o mesmo encontro sem apagar o trabalho da outra. */
function marcar(
  b: Banco,
  e: EncontroGravado,
  alunoId: number,
  venceu: boolean | null,
  u: UsuarioSimulado,
): void {
  if (e.data > hojeIso()) throw new Falha(409, 'encontro_futuro');
  const aluno = alunosDo(b, e).find((a) => a.id === alunoId);
  if (!aluno) throw new Falha(404, 'nao_encontrado');
  e.vencedores = e.vencedores.filter((id) => id !== alunoId);
  if (venceu === null) e.presentes = e.presentes.filter((p) => p.alunoId !== alunoId);
  else {
    if (!e.presentes.some((p) => p.alunoId === alunoId))
      e.presentes.push({ alunoId, turmaId: aluno.turmaId });
    if (venceu) e.vencedores.push(alunoId);
  }
  // Mudar o valor no Champions não muda o que já foi lançado.
  e.pontos = e.presentes.length ? (e.pontos ?? valores(b)) : null;
  e.por = u.nome;
  e.em = new Date().toISOString();
}

/** Devolve `undefined` quando a chamada não é deste módulo. */
export function rotasClube(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const aluno = /^\/api\/clube\/alunos\/(\d+)$/.exec(url);
  if (aluno && metodo === 'GET') {
    exigir('clube:ver');
    const id = Number(aluno[1]);
    if (!alunosVisiveis(b, u).some((a) => a.id === id)) throw new Falha(404, 'nao_encontrado');
    return b.encontros
      .flatMap((e): IdaAoClube[] => {
        const p = e.presentes.find((x) => x.alunoId === id);
        return p
          ? [
              {
                id: e.id,
                data: e.data,
                tema: e.tema,
                turma: b.turmas.find((t) => t.id === p.turmaId)!.nome,
                venceu: e.vencedores.includes(id),
              },
            ]
          : [];
      })
      .sort((x, y) => y.data.localeCompare(x.data));
  }
  const rota = /^\/api\/clube(?:\/(\d+)(?:\/presencas\/(\d+))?)?$/.exec(url);
  if (!rota) return undefined;
  exigir(metodo === 'GET' ? 'clube:ver' : 'clube:marcar');
  if (!rota[1]) {
    if (metodo === 'GET') return painel(b, u);
    if (metodo !== 'POST') return undefined;
    b.encontros.push({
      ...conferir(b, corpo as DadosEncontro, u, null),
      id: proximoId(b.encontros),
      presentes: [],
      vencedores: [],
      pontos: null,
      por: u.nome,
      em: new Date().toISOString(),
    });
    return painel(b, u);
  }
  const e = b.encontros.find((x) => x.id === Number(rota[1]));
  if (!e || !alcanca(b, u, metodo === 'GET' ? 'ver' : 'marcar', e))
    throw new Falha(404, 'nao_encontrado');
  if (rota[2]) {
    if (metodo !== 'PUT' && metodo !== 'DELETE') return undefined;
    const venceu = metodo === 'PUT' ? !!(corpo as { venceu: boolean }).venceu : null;
    marcar(b, e, Number(rota[2]), venceu, u);
    return folha(b, e, u);
  }
  if (metodo === 'GET') return folha(b, e, u);
  if (metodo === 'PUT') Object.assign(e, conferir(b, corpo as DadosEncontro, u, e));
  else if (metodo === 'DELETE') b.encontros = b.encontros.filter((x) => x !== e);
  else return undefined;
  return painel(b, u);
}

const TEMAS = ['Travel stories', 'Food around the world', 'My favorite movie', 'Weekend plans'];

/** Encontros fictícios das últimas semanas e o próximo, para os testes de tela. */
export function encontrosDeExemplo(b: Banco): void {
  const professor = b.equipe.find((c) => c.tipo === 'professores' && c.idiomas.includes('Inglês'))!;
  for (let s = 4; s >= -1; s--) {
    const data = somarDias(hojeIso(), -7 * s - 1);
    const e: EncontroGravado = {
      id: proximoId(b.encontros),
      data,
      inicio: '18:00',
      fim: '19:00',
      tema: TEMAS[(s + 4) % TEMAS.length],
      idioma: 'Inglês',
      professorId: professor.id,
      presentes: [],
      vencedores: [],
      pontos: null,
      por: 'Lívia Rocha',
      em: new Date().toISOString(),
    };
    // O último fica sem presença, de propósito.
    if (s > 0) {
      e.presentes = alunosDo(b, e)
        .filter(
          (a) => (a.id + s) % 3 && b.turmas.find((t) => t.id === a.turmaId)!.idioma === e.idioma,
        )
        .map((a) => ({ alunoId: a.id, turmaId: a.turmaId }));
      e.vencedores = e.presentes.slice(s, s + 1).map((p) => p.alunoId);
      e.pontos = valores(b);
    }
    b.encontros.push(e);
  }
}
