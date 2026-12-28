import { Cargo, Escopo, Preferencias, PREFERENCIAS_PADRAO } from '../app/core/modelos';
import { Aluno, Responsavel, VinculoResponsavel } from '../app/features/alunos/modelos';
import { Colaborador } from '../app/features/equipe/modelos';
import { aulasIniciais } from './aulas-iniciais';
import { AnoLetivo } from '../app/features/ano-letivo/modelos';
import { PreferenciasPainel } from '../app/features/painel/modelos';
import type { NotificacaoGravada } from './avisar';
import type { ComunicadoGravado } from './comunicados';
import { comunicadosIniciais } from './comunicados-iniciais';
import { TipoAviso } from '../app/features/notificacoes/modelos';
import type { ArquivoGravado } from './arquivos';
import type { EventoGravado } from './calendario';
import { eventosIniciais } from './eventos-iniciais';
import type { PlanoGravado } from './planejamento';
import { planosIniciais } from './planos-iniciais';
import type { ResultadoGravado } from './ano-letivo';
import type { AulaGravada, CorrecaoGravada } from './frequencia';
import type { AlteracaoGravada, AvaliacaoGravada, NotaGravada, ObservacaoGravada } from './notas';
import { notasIniciais } from './notas-iniciais';
import { pessoasIniciais } from './pessoas-iniciais';
import type { TurmaGravada } from './turmas';
import { turmasIniciais } from './turmas-iniciais';
import { Avaliacao, Criterio, IdiomaEnsino, Livro } from '../app/features/materiais/modelos';

/** Dados fictícios. Nenhuma pessoa daqui existe. O marcador abaixo denuncia o mock num build de produção. */
export const MARCADOR = 'CCA_API_SIMULADA';

/** No banco o vínculo guarda só a referência; nome e contato vêm do cadastro do responsável. */
export interface AlunoGravado extends Omit<
  Aluno,
  'responsaveis' | 'turmas' | 'frequencia' | 'notas' | 'restrito'
> {
  responsaveis: (Pick<VinculoResponsavel, 'parentesco' | 'principal' | 'recebeComunicados'> & {
    responsavelId: number;
  })[];
}

/** As turmas do professor vêm do módulo de turmas, não do cadastro dele. */
export type ColaboradorGravado = Omit<Colaborador, 'turmas'>;

export interface UsuarioSimulado {
  /** Cadastro da pessoa em `equipe`. */
  colaboradorId: number;
  nome: string;
  email: string;
  senha: string;
  cargo: Cargo;
  tentativas: number;
  bloqueado: boolean;
  preferencias: Preferencias;
  /** Escolhas do dashboard; sem elas vale o padrão do cargo. */
  painel?: PreferenciasPainel;
  /** Tipos de notificação que a pessoa não quer receber. */
  avisosDesligados?: TipoAviso[];
}
export interface Banco {
  versao: number;
  usuarios: UsuarioSimulado[];
  livros: Livro[];
  alunos: AlunoGravado[];
  proximoAluno: number;
  responsaveis: Responsavel[];
  equipe: ColaboradorGravado[];
  turmas: TurmaGravada[];
  aulas: AulaGravada[];
  correcoes: CorrecaoGravada[];
  planos: PlanoGravado[];
  avaliacoes: AvaliacaoGravada[];
  notas: NotaGravada[];
  /** Toda mudança de nota já lançada, para auditoria. */
  alteracoes: AlteracaoGravada[];
  observacoes: ObservacaoGravada[];
  anos: AnoLetivo[];
  eventos: EventoGravado[];
  arquivos: ArquivoGravado[];
  comunicados: ComunicadoGravado[];
  notificacoes: NotificacaoGravada[];
  resultados: ResultadoGravado[];
  parametros: { alertaOcupacao: number; alertaFrequencia: number };
  sessao: string | null;
}

export const VERSAO_BANCO = 13;
const SENHA = 'demo-cca-2027';
const usuario = (
  colaboradorId: number,
  nome: string,
  conta: string,
  cargo: Cargo,
): UsuarioSimulado => ({
  colaboradorId,
  nome,
  email: `${conta}@demo.example`,
  senha: SENHA,
  cargo,
  tentativas: 0,
  bloqueado: false,
  preferencias: PREFERENCIAS_PADRAO,
});

const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const IDIOMAS_ENSINO: IdiomaEnsino[] = [
  { nome: 'Inglês', niveis: CEFR },
  { nome: 'Espanhol', niveis: CEFR },
];

const criterio = (nome: string, pontos: number, minimo: number | null = null): Criterio => ({
  nome,
  pontos,
  minimo,
});
const avaliacao = (
  unidades: number | null,
  unidadesPorProva: number | null,
  criterios: Criterio[],
): Avaliacao => ({
  versao: 1,
  unidades,
  unidadesPorProva,
  mediaMinima: 60,
  criterios,
});
// Regras informadas pela escola em 27/12/2026. O nível CEFR de cada livro é sugestão, a conferir por ela.
const interchange = () =>
  avaliacao(16, 2, [
    criterio('Prova escrita', 25, 16),
    criterio('Prova oral', 25),
    criterio('Thematic Class', 20),
    criterio('Workbook', 15),
    criterio('Participação', 15),
  ]);
const passages = () =>
  avaliacao(12, 1, [
    criterio('Prova escrita', 50, 20),
    criterio('Prova oral', 25),
    criterio('Thematic Class', 10),
    criterio('Workbook', 10),
    criterio('Participação', 5),
  ]);

function livrosIniciais(): Livro[] {
  const livro = (id: number, nome: string, colecao: string, resto: Partial<Livro>): Livro => ({
    id,
    nome,
    colecao,
    idioma: 'Inglês',
    nivel: null,
    publico: 'GERAL',
    editora: '',
    descricao: '',
    // Números de exemplo, a trocar pelos da escola. O espanhol fica sem, de propósito.
    paginas: colecao === 'Interchange' ? 150 : colecao === 'Passages' ? 140 : null,
    proximoId: null,
    disponivel: true,
    ativo: null,
    rascunho: null,
    ...resto,
  });
  return [
    livro(1, 'Interchange Intro', 'Interchange', {
      nivel: 'A1',
      proximoId: 2,
      ativo: interchange(),
    }),
    livro(2, 'Interchange 1', 'Interchange', { nivel: 'A2', proximoId: 3, ativo: interchange() }),
    livro(3, 'Interchange 2', 'Interchange', { nivel: 'B1', proximoId: 4, ativo: interchange() }),
    livro(4, 'Interchange 3', 'Interchange', { nivel: 'B1', proximoId: 5, ativo: interchange() }),
    livro(5, 'Passages 1', 'Passages', { nivel: 'B2', proximoId: 6, ativo: passages() }),
    livro(6, 'Passages 2', 'Passages', { nivel: 'C1', ativo: passages() }),
    ...['I', 'II', 'III'].map((v, i) =>
      livro([7, 10, 11][i], `Guess What ${v}`, 'Guess What', {
        publico: 'INFANTIL',
        proximoId: [10, 11, null][i],
        rascunho: avaliacao(null, null, [criterio('Prova escrita', 20)]),
      }),
    ),
    ...['Starter', 'I', 'II'].map((v, i) =>
      livro([8, 12, 13][i], `Global Changer ${v}`, 'Global Changer', {
        publico: 'INFANTIL',
        proximoId: [12, 13, null][i],
        rascunho: avaliacao(null, null, [criterio('Prova escrita', 60)]),
      }),
    ),
    ...['A1', 'A2.1', 'A2.2', 'B1.1', 'B1.2'].map((v, i) =>
      livro([9, 14, 15, 16, 17][i], `Espacio Joven ${v}`, 'Espacio Joven', {
        idioma: 'Espanhol',
        nivel: v.slice(0, 2),
        proximoId: [14, 15, 16, 17, null][i],
      }),
    ),
  ];
}

export const bancoInicial = (): Banco => {
  const pessoas = pessoasIniciais();
  const livros = livrosIniciais();
  const turmas = turmasIniciais(pessoas.alunos, pessoas.equipe);
  for (const t of turmas) t.avaliacao = livros.find((l) => l.id === t.livroId)!.ativo;
  return {
    versao: VERSAO_BANCO,
    sessao: null,
    usuarios: [
      usuario(4, 'Helena Prado', 'direcao', 'DIRECAO'),
      usuario(5, 'Marcos Teles', 'coordenacao', 'COORDENACAO'),
      usuario(6, 'Lívia Rocha', 'secretaria', 'SECRETARIA'),
      usuario(1, 'Daniel Nunes', 'professor', 'PROFESSOR'),
    ],
    livros,
    ...pessoas,
    turmas,
    ...aulasIniciais({ turmas, equipe: pessoas.equipe }),
    planos: planosIniciais({ turmas, livros, equipe: pessoas.equipe }),
    ...notasIniciais(turmas),
    alteracoes: [],
    observacoes: [],
    // O ano inteiro, para a demonstração funcionar em qualquer data.
    anos: [0, 1].map((n) => {
      const ano = new Date().getFullYear() + n;
      return { ano, inicio: `${ano}-01-01`, fim: `${ano}-12-31` };
    }),
    eventos: eventosIniciais(),
    arquivos: [],
    comunicados: comunicadosIniciais({ id: 4, nome: 'Helena Prado' }),
    notificacoes: [],
    resultados: [],
    parametros: { alertaOcupacao: 80, alertaFrequencia: 70 },
  };
};

const modulos = (escopo: Escopo, ...ids: string[]) =>
  Object.fromEntries(ids.map((i) => [`${i}:ver`, escopo]));
const GERAIS = ['dashboard', 'materiais', 'calendario', 'comunicados', 'champions'];
const ACADEMICO = ['alunos', 'turmas', 'horarios', 'frequencia', 'avaliacoes'];

const EDITA_CADASTROS: Record<string, Escopo> = {
  'alunos:editar': 'TODOS',
  'turmas:editar': 'TODOS',
  'professores:editar': 'TODOS',
  'funcionarios:editar': 'TODOS',
  'ausencias:registrar': 'TODOS',
  'calendario:editar': 'TODOS',
};

export const PERMISSOES: Record<Cargo, Record<string, Escopo>> = {
  DIRECAO: {
    'comunicados:editar': 'TODOS',
    'comunicados:leituras': 'TODOS',
    'meta:editar': 'TODOS',
    ...EDITA_CADASTROS,
    'excecoes:autorizar': 'TODOS',
    'ano:editar': 'TODOS',
    'fechamento:revisar': 'TODOS',
    'fechamento:confirmar': 'TODOS',
    'notas:reabrir': 'TODOS',
    'chamada:registrar': 'TODOS',
    'notas:lancar': 'TODOS',
    'boletim:observar': 'TODOS',
    'chamada:aprovar': 'TODOS',
    'planejamento:editar': 'TODOS',
    'planejamento:comentar': 'TODOS',
    'faltas:justificar': 'TODOS',
    ...modulos(
      'TODOS',
      ...GERAIS,
      ...ACADEMICO,
      'professores',
      'funcionarios',
      'planejamento',
      'documentos',
      'relatorios',
      'usuarios',
      'configuracoes',
      'seguranca',
    ),
    'materiais:editar': 'TODOS',
  },
  COORDENACAO: {
    'meta:editar': 'TODOS',
    'calendario:editar': 'TODOS',
    'fechamento:revisar': 'TODOS',
    'notas:reabrir': 'TODOS',
    'notas:lancar': 'TODOS',
    'boletim:observar': 'TODOS',
    'chamada:aprovar': 'TODOS',
    'planejamento:comentar': 'TODOS',
    'ausencias:registrar': 'TODOS',
    ...modulos('TODOS', ...GERAIS, ...ACADEMICO, 'professores', 'planejamento', 'relatorios'),
    'materiais:editar': 'TODOS',
  },
  SECRETARIA: {
    'comunicados:editar': 'TODOS',
    ...EDITA_CADASTROS,
    'faltas:justificar': 'TODOS',
    ...modulos(
      'TODOS',
      ...GERAIS,
      ...ACADEMICO,
      'professores',
      'funcionarios',
      'documentos',
      'relatorios',
    ),
    'materiais:editar': 'TODOS',
  },
  PROFESSOR: {
    'meta:editar': 'PROPRIAS_TURMAS',
    'chamada:registrar': 'PROPRIAS_TURMAS',
    'planejamento:editar': 'PROPRIAS_TURMAS',
    'notas:lancar': 'PROPRIAS_TURMAS',
    'boletim:observar': 'PROPRIAS_TURMAS',
    'faltas:justificar': 'PROPRIAS_TURMAS',
    ...modulos('TODOS', ...GERAIS),
    ...modulos('PROPRIAS_TURMAS', ...ACADEMICO, 'planejamento'),
  },
};
