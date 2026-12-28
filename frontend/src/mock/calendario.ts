import { DadosEvento, Evento, semAula, TIPOS_EVENTO } from '../app/features/calendario/modelos';
import { MAX_ANEXOS } from '../app/shared/anexos.service';
import { dataValida, hojeIso, somarDias } from '../app/shared/formatos';
import { anexosDe, podeAnexar } from './arquivos';
import type { Banco, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { TurmaGravada, turmasVisiveis } from './turmas';

export interface EventoGravado extends DadosEvento {
  id: number;
  por: string;
  em: string;
  /** Sai das telas, mas o registro fica para a auditoria. */
  excluido?: { por: string; em: string };
}

const MAX_DIAS = 400;
const DIAS_PROXIMOS = 30;
const MAX_PROXIMOS = 5;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Feriado ou recesso da escola toda ou desta turma. */
export const diaSemAula = (b: Banco, t: TurmaGravada, data: string): boolean =>
  b.eventos.some(
    (e) =>
      !e.excluido &&
      semAula(e.tipo) &&
      e.inicio <= data &&
      e.fim >= data &&
      (!e.turmaIds.length || e.turmaIds.includes(t.id)),
  );

function ler(b: Banco, e: EventoGravado, visiveis: TurmaGravada[]): Evento {
  const { turmaIds, anexoIds, excluido: _, ...resto } = e;
  return {
    ...resto,
    geral: !turmaIds.length,
    turmas: visiveis
      .filter((t) => turmaIds.includes(t.id))
      .map(({ id, nome, emoji, idioma }) => ({ id, nome, emoji, idioma })),
    anexos: anexosDe(b, anexoIds),
  };
}

const doAno = (b: Banco): Evento[] =>
  b.anos.flatMap((a) =>
    (['INICIO_ANO', 'FIM_ANO'] as const).map((tipo): Evento => {
      const data = tipo === 'INICIO_ANO' ? a.inicio : a.fim;
      return {
        id: null,
        tipo,
        titulo: String(a.ano),
        descricao: '',
        inicio: data,
        fim: data,
        horaInicio: '',
        horaFim: '',
        geral: true,
        turmas: [],
        anexos: [],
        por: '',
        em: '',
      };
    }),
  );

/** Gerais e das turmas ao alcance da pessoa. */
const alcancados = (b: Banco, visiveis: TurmaGravada[]) =>
  b.eventos.filter(
    (e) => !e.excluido && (!e.turmaIds.length || visiveis.some((t) => e.turmaIds.includes(t.id))),
  );

function entre(b: Banco, u: UsuarioSimulado, de: string, ate: string): Evento[] {
  const visiveis = turmasVisiveis(b, u);
  return [...doAno(b), ...alcancados(b, visiveis).map((e) => ler(b, e, visiveis))]
    .filter((e) => e.inicio <= ate && e.fim >= de)
    .sort(
      (x, y) =>
        x.inicio.localeCompare(y.inicio) ||
        x.horaInicio.localeCompare(y.horaInicio) ||
        x.titulo.localeCompare(y.titulo, 'pt-BR'),
    );
}

/** Os próximos, contando os que já começaram e ainda não terminaram. */
export function proximosEventos(b: Banco, u: UsuarioSimulado): Evento[] {
  const agora = new Date();
  const hoje = hojeIso(agora);
  const hora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
  return entre(b, u, hoje, somarDias(hoje, DIAS_PROXIMOS))
    .filter((e) => e.fim > hoje || !e.horaFim || e.horaFim > hora)
    .slice(0, MAX_PROXIMOS);
}

function conferir(b: Banco, e: DadosEvento, antes: EventoGravado | null, u: UsuarioSimulado) {
  const titulo = e.titulo.trim();
  const descricao = e.descricao.trim();
  const turmaIds = [...new Set(e.turmaIds)];
  const anexoIds = [...new Set(e.anexoIds)];
  exigirValido(titulo && titulo.length <= 120 && descricao.length <= 2000);
  exigirValido((TIPOS_EVENTO as readonly string[]).includes(e.tipo));
  exigirValido(dataValida(e.inicio) && dataValida(e.fim) && e.fim >= e.inicio);
  exigirValido(somarDias(e.inicio, MAX_DIAS) > e.fim);
  // Feriado e recesso são sempre de dia inteiro.
  const inteiro = !e.horaInicio && !e.horaFim;
  exigirValido(inteiro || (HORA.test(e.horaInicio) && HORA.test(e.horaFim) && !semAula(e.tipo)));
  exigirValido(inteiro || e.fim > e.inicio || e.horaFim > e.horaInicio);
  exigirValido(
    turmaIds.every((id) =>
      b.turmas.some((t) => t.id === id && (t.situacao === 'ATIVA' || antes?.turmaIds.includes(id))),
    ),
  );
  exigirValido(
    anexoIds.length <= MAX_ANEXOS &&
      anexoIds.every((id) => podeAnexar(b, id, antes?.anexoIds ?? [], u)),
  );
  const { tipo, inicio, fim, horaInicio, horaFim } = e;
  return { tipo, titulo, descricao, inicio, fim, horaInicio, horaFim, turmaIds, anexoIds };
}

export function rotasCalendario(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const [caminho, busca] = url.split('?');
  if (metodo === 'GET' && caminho === '/api/calendario') {
    exigir('calendario:ver');
    const q = new URLSearchParams(busca);
    const [de, ate] = [q.get('de') ?? '', q.get('ate') ?? ''];
    exigirValido(dataValida(de) && dataValida(ate) && ate >= de && ate < somarDias(de, MAX_DIAS));
    return entre(b, u, de, ate);
  }
  const visiveis = () => turmasVisiveis(b, u);
  const quem = () => ({ por: u.nome, em: new Date().toISOString() });
  if (metodo === 'POST' && caminho === '/api/eventos') {
    exigir('calendario:editar');
    const novo: EventoGravado = {
      ...conferir(b, corpo as DadosEvento, null, u),
      id: Math.max(0, ...b.eventos.map((e) => e.id)) + 1,
      ...quem(),
    };
    b.eventos.push(novo);
    return ler(b, novo, visiveis());
  }
  const id = /^\/api\/eventos\/(\d+)$/.exec(caminho)?.[1];
  if (!id) return undefined;
  exigir('calendario:ver');
  const evento = alcancados(b, visiveis()).find((e) => e.id === Number(id));
  if (!evento) throw new Falha(404, 'nao_encontrado');
  if (metodo === 'GET') return ler(b, evento, visiveis());
  exigir('calendario:editar');
  if (metodo === 'PUT') {
    Object.assign(evento, conferir(b, corpo as DadosEvento, evento, u), quem());
    return ler(b, evento, visiveis());
  }
  if (metodo === 'DELETE') {
    evento.excluido = quem();
    return {};
  }
  return undefined;
}

/** O arquivo de um evento abre para quem vê o evento; o ainda não salvo, só para quem enviou. */
export function abrirArquivo(b: Banco, id: number, u: UsuarioSimulado): string {
  const arquivo = b.arquivos.find((a) => a.id === id);
  const donos = b.eventos.filter((e) => e.anexoIds.includes(id));
  const vistos = alcancados(b, turmasVisiveis(b, u));
  const pode = donos.length ? donos.some((e) => vistos.includes(e)) : arquivo?.por === u.email;
  if (!arquivo || !pode) throw new Falha(404, 'nao_encontrado');
  return arquivo.conteudo;
}
