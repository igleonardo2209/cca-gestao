import { SessaoService } from '../../core/sessao.service';
import { GRAFICOS, ItemPainel, PreferenciasPainel, Tamanho } from './modelos';

interface ItemCatalogo {
  id: string;
  /** Do padrão para os outros. */
  tamanhos: Tamanho[];
  pode: (s: SessaoService) => boolean;
}
/** Quem só alcança as próprias turmas. */
const professor = (s: SessaoService) => !s.alcancaTodos('turmas:ver');
const sempre = () => true;
const numero = (id: string, pode: ItemCatalogo['pode'] = sempre): ItemCatalogo => ({
  id,
  tamanhos: ['P', 'M'],
  pode,
});
const lista = (id: string, pode: ItemCatalogo['pode'] = sempre): ItemCatalogo => ({
  id,
  tamanhos: ['M', 'G'],
  pode,
});

/** Tudo que o dashboard sabe mostrar, na ordem padrão. O texto vem de `cartoes.<id>`. */
export const CATALOGO: ItemCatalogo[] = [
  { id: 'solicitacoes', tamanhos: ['G', 'M'], pode: (s) => s.pode('solicitacoes:ver') },
  { id: 'falhas', tamanhos: ['G', 'M'], pode: (s) => s.pode('falhas:ver') },
  {
    id: 'proximo_livro',
    tamanhos: ['G', 'M'],
    pode: (s) => s.pode('matriculas:editar'),
  },
  {
    id: 'proxima_aula',
    tamanhos: ['G', 'M'],
    pode: (s) => s.pode('chamada:registrar') && !s.alcancaTodos('chamada:registrar'),
  },
  numero('ativos'),
  numero('inativos', (s) => s.alcancaTodos('alunos:ver')),
  numero('turmas_ativas'),
  numero('em_risco'),
  lista('grafico_idiomas'),
  lista('grafico_evolucao'),
  lista('notificacoes'),
  lista('comunicados', (s) => s.pode('comunicados:ver')),
  lista('eventos'),
  lista('frequencia_baixa'),
  lista('desempenho_baixo'),
  lista('aniversariantes'),
  { id: 'planejamento', tamanhos: ['G', 'M'], pode: (s) => s.pode('planejamento:ver') },
  { id: 'andamento', tamanhos: ['G', 'M'], pode: (s) => s.pode('turmas:ver') },
  ...GRAFICOS.filter((g) => g !== 'idiomas' && g !== 'evolucao').map((g) => lista(`grafico_${g}`)),
  lista('lotacao'),
  lista('atividades'),
  lista('livros', (s) => s.pode('materiais:editar')),
  { id: 'atalhos', tamanhos: ['G', 'M'], pode: sempre },
];

const ATALHOS = [
  ...['alunos', 'turmas', 'horarios', 'frequencia', 'avaliacoes', 'planejamento'],
  ...['calendario', 'comunicados'],
  ...['professores', 'materiais'],
];
/** O professor começa com o que é da rotina dele; o resto ele pode adicionar. */
const FORA_DO_PROFESSOR = new Set([
  ...['turmas_ativas', 'lotacao', 'atividades', 'grafico_idiomas', 'grafico_turmas'],
  ...['grafico_ocupacao', 'grafico_evolucao', 'grafico_aprovacao'],
]);

/** O que o professor vê primeiro: a aula, com as que faltam registrar, e os recados (D135). */
const PRIMEIRO_DO_PROFESSOR = ['proxima_aula', 'notificacoes', 'comunicados', 'solicitacoes'];
const posicao = (id: string): number => {
  const i = PRIMEIRO_DO_PROFESSOR.indexOf(id);
  return i < 0 ? PRIMEIRO_DO_PROFESSOR.length : i;
};

export const disponiveis = (s: SessaoService): ItemCatalogo[] => CATALOGO.filter((i) => i.pode(s));

export function padrao(s: SessaoService): PreferenciasPainel {
  return {
    itens: disponiveis(s)
      .filter((i) => !professor(s) || !FORA_DO_PROFESSOR.has(i.id))
      .sort((x, y) => (professor(s) ? posicao(x.id) - posicao(y.id) : 0))
      .map(({ id, tamanhos }) => ({
        id,
        tamanho: professor(s) && tamanhos[0] === 'P' ? 'M' : tamanhos[0],
      })),
    atalhos: ATALHOS.filter((a) => s.pode(`${a}:ver`)),
  };
}

/** Descarta o que saiu do sistema ou que o cargo deixou de alcançar. */
export function escolhidos(p: PreferenciasPainel | null, s: SessaoService): PreferenciasPainel {
  if (!p) return padrao(s);
  const pode = new Map(disponiveis(s).map((i) => [i.id, i]));
  return {
    itens: p.itens
      .filter((i) => pode.has(i.id))
      .map((i): ItemPainel => {
        const { tamanhos } = pode.get(i.id)!;
        return tamanhos.includes(i.tamanho) ? i : { ...i, tamanho: tamanhos[0] };
      }),
    atalhos: p.atalhos.filter((a) => s.pode(`${a}:ver`)),
  };
}
