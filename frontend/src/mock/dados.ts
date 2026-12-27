import { Cargo, Escopo, Preferencias, PREFERENCIAS_PADRAO } from '../app/core/modelos';
import { Material } from '../app/features/materiais/modelos';

/** Dados fictícios. Nenhuma pessoa daqui existe. O marcador abaixo denuncia o mock num build de produção. */
export const MARCADOR = 'CCA_API_SIMULADA';

export interface UsuarioSimulado {
  nome: string;
  email: string;
  senha: string;
  cargo: Cargo;
  tentativas: number;
  bloqueado: boolean;
  preferencias: Preferencias;
}
export interface Banco {
  versao: number;
  usuarios: UsuarioSimulado[];
  materiais: Material[];
  sessao: string | null;
}

export const VERSAO_BANCO = 1;
const SENHA = 'demo-cca-2027';
const usuario = (nome: string, conta: string, cargo: Cargo): UsuarioSimulado => ({
  nome,
  email: `${conta}@demo.example`,
  senha: SENHA,
  cargo,
  tentativas: 0,
  bloqueado: false,
  preferencias: PREFERENCIAS_PADRAO,
});

export const bancoInicial = (): Banco => ({
  versao: VERSAO_BANCO,
  sessao: null,
  usuarios: [
    usuario('Helena Prado', 'direcao', 'DIRECAO'),
    usuario('Marcos Teles', 'coordenacao', 'COORDENACAO'),
    usuario('Lívia Rocha', 'secretaria', 'SECRETARIA'),
    usuario('Daniel Nunes', 'professor', 'PROFESSOR'),
  ],
  // Critérios informados pela escola em 27/12/2026. Os rascunhos ainda serão definidos por ela.
  materiais: [
    {
      id: 1,
      nome: 'Interchange',
      idioma: 'Inglês',
      rascunho: null,
      ativo: {
        versao: 1,
        mediaMinima: 60,
        criterios: [
          { nome: 'Prova escrita', pontos: 25, minimo: 16 },
          { nome: 'Prova oral', pontos: 25, minimo: null },
          { nome: 'Thematic Class', pontos: 20, minimo: null },
          { nome: 'Workbook', pontos: 15, minimo: null },
          { nome: 'Participação', pontos: 15, minimo: null },
        ],
      },
    },
    {
      id: 2,
      nome: 'Passages',
      idioma: 'Inglês',
      rascunho: null,
      ativo: {
        versao: 1,
        mediaMinima: 60,
        criterios: [
          { nome: 'Prova escrita', pontos: 50, minimo: 20 },
          { nome: 'Prova oral', pontos: 25, minimo: null },
          { nome: 'Thematic Class', pontos: 10, minimo: null },
          { nome: 'Workbook', pontos: 10, minimo: null },
          { nome: 'Participação', pontos: 5, minimo: null },
        ],
      },
    },
    {
      id: 3,
      nome: 'Guess What',
      idioma: 'Inglês',
      ativo: null,
      rascunho: {
        versao: 1,
        mediaMinima: 60,
        criterios: [{ nome: 'Prova escrita', pontos: 20, minimo: null }],
      },
    },
    {
      id: 4,
      nome: 'Game Changer',
      idioma: 'Inglês',
      ativo: null,
      rascunho: {
        versao: 1,
        mediaMinima: 60,
        criterios: [{ nome: 'Prova escrita', pontos: 60, minimo: null }],
      },
    },
    { id: 5, nome: 'Espacio Joven', idioma: 'Espanhol', ativo: null, rascunho: null },
  ],
});

const modulos = (escopo: Escopo, ...ids: string[]) =>
  Object.fromEntries(ids.map((i) => [`${i}:ver`, escopo]));
const GERAIS = ['dashboard', 'materiais', 'calendario', 'comunicados', 'champions'];
const ACADEMICO = ['alunos', 'turmas', 'horarios', 'frequencia', 'avaliacoes'];

export const PERMISSOES: Record<Cargo, Record<string, Escopo>> = {
  DIRECAO: {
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
    'criterios:editar': 'TODOS',
  },
  COORDENACAO: {
    ...modulos('TODOS', ...GERAIS, ...ACADEMICO, 'professores', 'planejamento', 'relatorios'),
    'criterios:editar': 'TODOS',
  },
  SECRETARIA: {
    ...modulos(
      'TODOS',
      ...GERAIS,
      ...ACADEMICO,
      'professores',
      'funcionarios',
      'documentos',
      'relatorios',
    ),
    'criterios:editar': 'TODOS',
  },
  PROFESSOR: {
    ...modulos('TODOS', ...GERAIS),
    ...modulos('PROPRIAS_TURMAS', ...ACADEMICO, 'planejamento'),
  },
};
