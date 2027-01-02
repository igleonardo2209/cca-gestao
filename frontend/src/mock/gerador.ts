import type { TipoEvento } from '../app/features/calendario/modelos';
import type { EventoFolha } from '../app/features/gerador/folhas/base';
import {
  DadosMaterial,
  DadosPedidoLivro,
  MAX_MATERIAL,
  MAX_QUANTIDADE,
  PainelGerador,
} from '../app/features/gerador/modelos';
import { dataValida } from '../app/shared/formatos';
import type { Pagamento } from '../app/features/proximo-livro/modelos';
import { proximoId } from './acessos';
import type { Banco, UsuarioSimulado } from './dados';
import { permissoesDe } from './dados';
import { exigirValido, Falha } from './falha';
import { alunosVisiveis, turmasVisiveis } from './turmas';
import { LIVRO_A_DEFINIR } from '../app/features/materiais/modelos';

interface Autoria {
  id: number;
  autorId: number;
  por: string;
  em: string;
}
export type MaterialGravado = DadosMaterial & Autoria;
/** O pagamento entra pela lista de próximo livro; a folha do gerador não mostra. */
export type PedidoLivroGravado = DadosPedidoLivro & Autoria & { pagamento: Pagamento | null };

const MAX_PROFESSOR = 40;
/** Assunto interno da equipe não vai para o calendário que a escola entrega. */
const TIPO: Partial<Record<TipoEvento, EventoFolha['tipo']>> = {
  FERIADO: 'fe',
  RECESSO: 're',
  THEMATIC: 'tc',
  COMEMORACAO: 'ev',
  REUNIAO_PAIS: 'ev',
  OUTRO: 'ev',
};

function painel(b: Banco, u: UsuarioSimulado): PainelGerador {
  const tudo = permissoesDe(b, u)['alunos:ver'] === 'TODOS';
  const alunos = alunosVisiveis(b, u).filter((a) => !a.anonimizado);
  const nomeDo = new Map(alunos.map((a) => [a.id, a.nome]));
  const livro = (id: number) => b.livros.find((l) => l.id === id)!;
  const autoria = ({ id, autorId, por, em }: Autoria) => ({
    id,
    por,
    em,
    podeMudar: tudo || autorId === u.colaboradorId,
  });
  const alfabetica = (x: string, y: string) => x.localeCompare(y, 'pt-BR');
  return {
    turmas: turmasVisiveis(b, u)
      .filter((t) => t.situacao === 'ATIVA')
      .map((t) => ({
        id: t.id,
        nome: t.nome,
        emoji: t.emoji,
        idioma: t.idioma,
        livroId: livro(t.livroId).nome === LIVRO_A_DEFINIR ? null : t.livroId,
        avaliacao: t.avaliacao,
        professor: b.equipe.find((c) => c.id === t.professorId)!.nome,
        horarios: t.horarios,
        alunos: t.vinculos
          .flatMap((v) => (v.fim ? [] : (nomeDo.get(v.alunoId) ?? [])))
          .sort(alfabetica),
      }))
      .sort((x, y) => alfabetica(x.nome, y.nome)),
    livros: b.livros
      .filter((l) => l.nome !== LIVRO_A_DEFINIR)
      .map((l) => ({
        id: l.id,
        nome: l.nome,
        idioma: l.idioma,
        avaliacao: l.ativo,
        pdf: l.pdf ?? null,
        provas: l.provasPdf ?? {},
        gabaritos: l.gabaritosPdf ?? {},
      })),
    professores: b.equipe
      .filter((c) => c.tipo === 'professores' && c.ativo)
      .map((c) => c.nome)
      .sort(alfabetica),
    eventos: b.eventos.flatMap((e) => {
      const tipo = TIPO[e.tipo];
      return tipo && !e.turmaIds.length
        ? [{ tipo, nome: e.titulo, inicio: e.inicio, fim: e.fim }]
        : [];
    }),
    alunos: alunos
      .filter((a) => a.situacao === 'ATIVO')
      .map(({ id, nome, codigo }) => ({ id, nome, codigo }))
      .sort((x, y) => alfabetica(x.nome, y.nome)),
    materiais: b.materiaisPedidos.map(({ nome, quantidade, professor, ...m }) => ({
      nome,
      quantidade,
      professor,
      ...autoria(m),
    })),
    // Traz nome de aluno: quem só alcança as próprias turmas vê apenas o que pediu para elas.
    pedidos: b.pedidosLivros
      .filter((p) => nomeDo.has(p.alunoId))
      .map(({ alunoId, livroId, chegada, entrega, ...p }) => ({
        alunoId,
        livroId,
        chegada,
        entrega,
        aluno: nomeDo.get(alunoId)!,
        livro: livro(livroId).nome,
        ...autoria(p),
      })),
  };
}

function conferirMaterial(d: DadosMaterial): DadosMaterial {
  const [nome, quantidade, professor] = [d.nome, d.quantidade, d.professor].map((x) =>
    String(x ?? '').trim(),
  );
  exigirValido(nome && nome.length <= MAX_MATERIAL);
  exigirValido(quantidade.length <= MAX_QUANTIDADE && professor.length <= MAX_PROFESSOR);
  return { nome, quantidade, professor };
}
function conferirPedido(b: Banco, d: DadosPedidoLivro, u: UsuarioSimulado): DadosPedidoLivro {
  const { alunoId, livroId, chegada, entrega } = d;
  exigirValido(alunosVisiveis(b, u).some((a) => a.id === alunoId && !a.anonimizado));
  exigirValido(b.livros.some((l) => l.id === livroId && l.nome !== LIVRO_A_DEFINIR));
  exigirValido([chegada, entrega].every((x) => x === '' || dataValida(x)));
  exigirValido(!chegada || !entrega || entrega >= chegada);
  return { alunoId, livroId, chegada, entrega };
}

/** Livro pago não sai da folha, não passa para outro aluno nem vira outro livro. */
function conferirPago(p: PedidoLivroGravado, novos: object | null): void {
  const n = novos as DadosPedidoLivro | null;
  if (p.pagamento && (n?.alunoId !== p.alunoId || n.livroId !== p.livroId))
    throw new Falha(409, 'livro_pago');
}

/** Devolve `undefined` quando a chamada não é deste módulo. */
export function rotasGerador(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  if (url === '/api/gerador' && metodo === 'GET') {
    exigir('gerador:ver');
    return painel(b, u);
  }
  const r = /^\/api\/gerador\/(materiais|livros)(?:\/(\d+))?$/.exec(url);
  if (!r) return undefined;
  exigir('gerador:editar');
  const parte = r[1] === 'materiais' ? 'materiaisPedidos' : 'pedidosLivros';
  const dados = () =>
    r[1] === 'materiais'
      ? conferirMaterial(corpo as DadosMaterial)
      : conferirPedido(b, corpo as DadosPedidoLivro, u);
  const lista = b[parte] as Autoria[];
  if (metodo === 'POST' && !r[2]) {
    lista.push({
      ...dados(),
      ...(parte === 'pedidosLivros' && { pagamento: null }),
      id: proximoId(lista),
      autorId: u.colaboradorId,
      por: u.nome,
      em: new Date().toISOString(),
    });
    return painel(b, u);
  }
  const alcancado = painel(b, u)[r[1] === 'materiais' ? 'materiais' : 'pedidos'].find(
    (x) => x.id === Number(r[2]),
  );
  if (!alcancado) throw new Falha(404, 'nao_encontrado');
  if (!alcancado.podeMudar) throw new Falha(403, 'sem_permissao');
  const gravado = lista.find((x) => x.id === alcancado.id)!;
  const novos = metodo === 'PUT' ? dados() : null;
  if (parte === 'pedidosLivros') conferirPago(gravado as PedidoLivroGravado, novos);
  if (novos) Object.assign(gravado, novos);
  else if (metodo === 'DELETE')
    lista.splice(
      lista.findIndex((x) => x.id === alcancado.id),
      1,
    );
  else return undefined;
  return painel(b, u);
}
