import type { TipoEvento } from '../app/features/calendario/modelos';
import {
  AjustesTv,
  AniversarianteTv,
  AvisoTv,
  ControleTv,
  DadosAvisoTv,
  EventoTv,
  MAX_AVISO,
  PAINEIS,
  SEGUNDOS,
  TelaTv,
  trimestreDe,
} from '../app/features/tv/modelos';
import { dataValida, hojeIso, somarDias } from '../app/shared/formatos';
import { proximoId } from './acessos';
import { eventosEntre } from './calendario';
import { doisNomes, placarDe, placares } from './champions';
import { Banco, permissoesDe, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { fotoDe } from './fotos';
import { imagemDe } from './lgpd';
import { fazHoje } from './painel';

const OPCOES = [...PAINEIS, 'idade'] as const;
const DIAS_DE_EVENTOS = 90;
const MAX_EVENTOS = 12;
/** Assunto interno da equipe não vai para a recepção. */
const INTERNOS: TipoEvento[] = ['REUNIAO_PEDAGOGICA', 'PRAZO'];

function aniversariantes(b: Banco): AniversarianteTv[] {
  const mes = hojeIso().slice(5, 7);
  const base = (p: { id: number; nome: string; nascimento: string }) => ({
    id: p.id,
    nome: doisNomes(p.nome),
    dia: Number(p.nascimento.slice(8)),
    hoje: fazHoje(p.nascimento),
    // Sem a opção, o número nem sai do servidor.
    idade: b.tv.idade ? Number(hojeIso().slice(0, 4)) - Number(p.nascimento.slice(0, 4)) : null,
  });
  const doMes = (p: { nascimento: string }) => p.nascimento.slice(5, 7) === mes;
  return [
    ...b.alunos
      .filter((a) => a.situacao === 'ATIVO' && !a.anonimizado && doMes(a))
      .map((a): AniversarianteTv => {
        const turma = b.turmas.find(
          (t) => t.situacao === 'ATIVA' && t.vinculos.some((v) => v.alunoId === a.id && !v.fim),
        );
        const imagem = imagemDe(b, a);
        return {
          ...base(a),
          dono: 'alunos',
          turma: turma?.nome ?? '',
          emoji: turma?.emoji ?? '',
          // Qualquer visitante vê a tela: foto de aluno, só com autorização registrada e valendo.
          foto: imagem && !imagem.revogadaEm ? fotoDe(b, 'alunos', a.id) : 0,
        };
      }),
    ...b.equipe
      .filter((c) => c.ativo && c.nascimento && doMes(c))
      .map((c): AniversarianteTv => ({
        ...base(c),
        dono: 'equipe',
        turma: '',
        emoji: '',
        foto: fotoDe(b, 'equipe', c.id),
      })),
  ].sort((x, y) => x.dia - y.dia || x.nome.localeCompare(y.nome, 'pt-BR'));
}

function eventos(b: Banco, u: UsuarioSimulado): EventoTv[] {
  const hoje = hojeIso();
  return eventosEntre(b, u, hoje, somarDias(hoje, DIAS_DE_EVENTOS))
    .filter((e) => e.geral && !INTERNOS.includes(e.tipo))
    .slice(0, MAX_EVENTOS)
    .map(({ tipo, titulo, inicio, fim, horaInicio, horaFim }) => ({
      tipo,
      titulo,
      inicio,
      fim,
      horaInicio,
      horaFim,
    }));
}

/** Mais novos primeiro. */
const avisos = (b: Banco): AvisoTv[] =>
  [...b.avisosTv].sort((x, y) => y.inicio.localeCompare(x.inicio) || y.id - x.id);

function tela(b: Banco, u: UsuarioSimulado): TelaTv {
  const hoje = hojeIso();
  return {
    hoje,
    ajustes: b.tv,
    aniversariantes: aniversariantes(b),
    avisos: avisos(b)
      .filter((a) => a.inicio <= hoje && (!a.fim || a.fim >= hoje))
      .map(({ id, texto, inicio }) => ({ id, texto, inicio })),
    eventos: eventos(b, u),
    criterios: b.championsCriterios,
    placares: placares(b),
  };
}
const controle = (b: Banco): ControleTv => ({
  ajustes: b.tv,
  avisos: avisos(b),
});

function conferirAviso(d: DadosAvisoTv): DadosAvisoTv {
  const texto = d.texto.trim();
  exigirValido(texto && texto.length <= MAX_AVISO && dataValida(d.inicio));
  exigirValido(!d.fim || (dataValida(d.fim) && d.fim >= d.inicio));
  return { texto, inicio: d.inicio, fim: d.fim };
}

/** Devolve `undefined` quando a chamada não é deste módulo. */
export function rotasTv(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const foto = /^GET \/api\/tv\/fotos\/(alunos|equipe)\/(\d+)$/.exec(`${metodo} ${url}`);
  if (foto || (metodo === 'GET' && url === '/api/tv')) {
    if (!('tv:exibir' in permissoesDe(b, u))) exigir('tv:ver');
    if (!foto) return tela(b, u);
    // Só a foto de quem está na tela.
    const naTela = aniversariantes(b).some(
      (p) => p.dono === foto[1] && p.id === Number(foto[2]) && p.foto,
    );
    if (!naTela) throw new Falha(404, 'nao_encontrado');
    return b.fotos.find((f) => f.dono === foto[1] && f.id === Number(foto[2]))!.conteudo;
  }
  const rota = /^\/api\/tv\/(controle|ajustes|avisos)(?:\/(\d+))?$/.exec(url);
  if (!rota) return undefined;
  const [, parte, id] = rota;
  exigir('tv:ver');
  if (parte === 'controle') return metodo === 'GET' && !id ? controle(b) : undefined;
  exigir('tv:editar');
  if (parte === 'ajustes') {
    if (metodo !== 'PUT' || id) return undefined;
    const d = corpo as AjustesTv;
    exigirValido(
      Number.isInteger(d.segundos) && d.segundos >= SEGUNDOS.min && d.segundos <= SEGUNDOS.max,
    );
    exigirValido(OPCOES.every((p) => typeof d[p] === 'boolean'));
    for (const p of OPCOES) b.tv[p] = d[p];
    b.tv.segundos = d.segundos;
    return controle(b);
  }
  if (metodo === 'POST' && !id) {
    b.avisosTv.push({
      id: proximoId(b.avisosTv),
      ...conferirAviso(corpo as DadosAvisoTv),
      por: u.nome,
    });
    return controle(b);
  }
  const aviso = b.avisosTv.find((a) => a.id === Number(id));
  if (!aviso) throw new Falha(404, 'nao_encontrado');
  if (metodo === 'PUT') Object.assign(aviso, conferirAviso(corpo as DadosAvisoTv), { por: u.nome });
  else if (metodo === 'DELETE') b.avisosTv = b.avisosTv.filter((a) => a !== aviso);
  else return undefined;
  return controle(b);
}
