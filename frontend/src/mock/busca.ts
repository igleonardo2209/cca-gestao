import { Achado, GrupoAchado } from '../app/core/modelos';
import { buscar, palavras } from '../app/shared/buscar';
import { simplificar } from '../app/shared/formatos';
import { comunicadosVisiveis } from './comunicados';
import { Banco, permissoesDe, UsuarioSimulado } from './dados';
import { exigirValido } from './falha';
import { alunosVisiveis, turmasVisiveis } from './turmas';

const POR_GRUPO = 5;
type Item = Achado & { palavras?: string[] };

/** A busca do topo: só no que a pessoa pode ver, com a regra de todas as buscas (D86). */
export function rotasBusca(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): GrupoAchado[] | undefined {
  if (`${metodo} ${url}` !== 'POST /api/busca') return undefined;
  exigir('dashboard:ver');
  const { termo } = corpo as { termo: string };
  exigirValido(typeof termo === 'string' && termo.length <= 100);
  if (simplificar(termo).trim().length < 2) return [];
  const pode = (p: string) => p in permissoesDe(b, u);
  const grupos: { id: GrupoAchado['id']; itens: Item[] }[] = [
    {
      id: 'alunos',
      itens: !pode('alunos:ver')
        ? []
        : alunosVisiveis(b, u).map((a) => ({
            texto: a.nome,
            detalhe: a.codigo,
            rota: ['/alunos', a.id],
          })),
    },
    {
      id: 'turmas',
      itens: !pode('turmas:ver')
        ? []
        : turmasVisiveis(b, u).map((t) => ({
            texto: t.nome,
            detalhe: b.livros.find((l) => l.id === t.livroId)?.nome ?? '',
            rota: ['/turmas', t.id],
          })),
    },
    {
      id: 'comunicados',
      itens: comunicadosVisiveis(b, u).map((c) => ({
        texto: c.titulo,
        detalhe: c.por,
        palavras: palavras(c.titulo),
        rota: ['/comunicados', c.id],
      })),
    },
  ];
  // Todos os grupos juntos: um nome achado em um deles dispensa os outros campos nos demais.
  const achados = buscar(
    grupos.flatMap((g) => g.itens),
    termo,
    (a) => a.texto,
    (a) => [a.detalhe, ...(a.palavras ?? [])],
  );
  return grupos
    .map((g) => ({
      id: g.id,
      itens: achados
        .filter((a) => g.itens.includes(a))
        .slice(0, POR_GRUPO)
        .map(({ texto, detalhe, rota }) => ({ texto, detalhe, rota })),
    }))
    .filter((g) => g.itens.length);
}
