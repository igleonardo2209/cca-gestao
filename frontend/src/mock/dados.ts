import type { MaterialGravado, PedidoLivroGravado } from './gerador';
import { enderecoTexto } from '../app/shared/modelos-pessoa';
import type { FalhaGravada } from './falhas';
import type { AlertaSeguranca } from '../app/features/seguranca/modelos';
import { proximoId, type AcessoGravado, type DoisFatores, type SessaoGravada } from './acessos';
import type { AuditoriaGravada } from './auditoria';
import type { Backup } from '../app/features/seguranca/privacidade';
import { backupsIniciais, type RestauracaoGravada } from './backups';
import type { ConsentimentoGravado, PedidoGravado } from './lgpd';
import { segurancaInicial } from './seguranca-inicial';
import type { PeriodoRematricula } from '../app/features/matriculas/modelos';
import { contratoInicial } from '../app/features/matriculas/texto-contrato';
import { contratosDeExemplo, type ContratoGravado } from './matriculas';
import type { FotoGravada } from './fotos';
import type { DocumentoGravado } from './documentos';
import { resultadosIniciais } from './resultados-iniciais';
import { turmaConcluida } from './turma-concluida';
import {
  CargoEditavel,
  DE_QUEM_DA_AULA,
  expandir,
  RegistroMudanca,
  RegraCargo,
  acessoTotal,
} from '../app/features/usuarios/modelos';
import {
  Configuracao,
  configuracaoInicial,
  instituicaoInicial,
  Regras,
  REGRAS_PADRAO,
} from '../app/features/configuracoes/modelos';
import { Movimento } from '../app/shared/modelos-pessoa';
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
import { completarFeriados, eventosIniciais } from './eventos-iniciais';
import type { PlanoGravado } from './planejamento';
import { planosIniciais } from './planos-iniciais';
import type { ResultadoGravado } from './ano-letivo';
import type { AnotacaoGravada } from './anotacoes';
import type { AulaGravada, CorrecaoGravada } from './frequencia';
import type { EncontroGravado } from './clube';
import { comSolicitacoes, type SolicitacaoGravada } from './solicitacoes';
import { comThematic, type ThematicGravada } from './thematic';
import type { ReposicaoGravada } from './reposicoes';
import type { AlteracaoGravada, AvaliacaoGravada, NotaGravada, ObservacaoGravada } from './notas';
import { comCriteriosEspanhol } from './criterios-espanhol';
import { notasIniciais } from './notas-iniciais';
import { pessoasIniciais } from './pessoas-iniciais';
import type { TurmaGravada } from './turmas';
import { PAISES, turmasIniciais } from './turmas-iniciais';
import { soDaEscola } from './sem-exemplos';
import { comTurmasDeTeste, paginasDeTeste, thematicsDeTeste } from './turmas-de-teste';
import {
  Avaliacao,
  Criterio,
  IdiomaEnsino,
  lacunas,
  Livro,
} from '../app/features/materiais/modelos';
import { AjustesTv, AvisoTv, CriterioChampions } from '../app/features/tv/modelos';
import type { PontosGravados } from './champions';
import { comClube, comPontosDaThematic, exemplosDaTv, tvInicial } from './tv-inicial';
import { PRIMEIRA_TV } from './usuarios';

/** Dados fictícios. Nenhuma pessoa daqui existe. O marcador abaixo denuncia o mock num build de produção. */
export const MARCADOR = 'CCA_API_SIMULADA';

/** No banco o vínculo guarda só a referência; nome e contato vêm do cadastro do responsável. */
export interface AlunoGravado extends Omit<
  Aluno,
  'responsaveis' | 'turmas' | 'frequencia' | 'notas' | 'restrito' | 'foto' | 'imagem'
> {
  responsaveis: (Pick<VinculoResponsavel, 'parentesco' | 'principal' | 'recebeComunicados'> & {
    responsavelId: number;
  })[];
}

/** As turmas do professor vêm do módulo de turmas, não do cadastro dele. */
export type ColaboradorGravado = Omit<Colaborador, 'turmas' | 'foto'>;

export interface UsuarioSimulado {
  /** Cadastro da pessoa em `equipe`. A conta da TV tem número próprio, sem cadastro. */
  colaboradorId: number;
  nome: string;
  email: string;
  usuario: string;
  senha: string;
  cargo: Cargo;
  tentativas: number;
  bloqueado: boolean;
  /** O bloqueio termina sozinho. Sem data, só a direção desbloqueia. */
  bloqueadoAte?: string;
  ativo: boolean;
  /** Senha entregue pela direção: precisa ser trocada na primeira entrada. */
  provisoria: boolean;
  senhaDesde: string;
  /** Só na simulação ficam legíveis; o servidor guarda apenas o hash. */
  senhasAnteriores: string[];
  ultimoAcesso: string | null;
  movimentos: Movimento[];
  preferencias: Preferencias;
  /** Escolhas do dashboard; sem elas vale o padrão do cargo. */
  painel?: PreferenciasPainel;
  /** Tipos de notificação que a pessoa não quer receber. */
  avisosDesligados?: TipoAviso[];
  /** Verificação em duas etapas. */
  doisFatores?: DoisFatores;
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
  reposicoes: ReposicaoGravada[];
  planos: PlanoGravado[];
  avaliacoes: AvaliacaoGravada[];
  notas: NotaGravada[];
  /** Toda mudança de nota já lançada, para auditoria. */
  alteracoes: AlteracaoGravada[];
  observacoes: ObservacaoGravada[];
  /** Observações internas sobre alunos. As de `observacoes` saem no boletim. */
  anotacoes: AnotacaoGravada[];
  anos: AnoLetivo[];
  eventos: EventoGravado[];
  arquivos: ArquivoGravado[];
  comunicados: ComunicadoGravado[];
  notificacoes: NotificacaoGravada[];
  resultados: ResultadoGravado[];
  documentos: DocumentoGravado[];
  fotos: FotoGravada[];
  /** O que passa na TV da recepção. */
  tv: AjustesTv;
  avisosTv: AvisoTv[];
  championsCriterios: CriterioChampions[];
  championsPontos: PontosGravados[];
  /** Conversation Club. */
  encontros: EncontroGravado[];
  thematics: ThematicGravada[];
  /** Pedidos entre a equipe, como os de impressão. */
  solicitacoes: SolicitacaoGravada[];
  /** Listas do gerador de documentos. */
  materiaisPedidos: MaterialGravado[];
  pedidosLivros: PedidoLivroGravado[];
  parametros: Regras;
  cargos: Record<CargoEditavel, RegraCargo>;
  configuracao: Omit<Configuracao, 'regras' | 'idiomas'>;
  idiomas: IdiomaEnsino[];
  /** Quem mudou o quê nas permissões (`cargo:X`) e em cada seção das configurações. */
  mudancas: (RegistroMudanca & { onde: string })[];
  sessao: string | null;
  /** Qual das `sessoes` é a deste navegador. */
  sessaoId: number | null;
  sessoes: SessaoGravada[];
  /** Senha certa, à espera do código da segunda etapa. */
  codigoPendente: { email: string; em: string } | null;
  acessos: AcessoGravado[];
  alertas: AlertaSeguranca[];
  falhas: FalhaGravada[];
  /** Uma data por solução: a conta por mês não muda se a falha voltar. */
  resolucoes: string[];
  auditoria: AuditoriaGravada[];
  backups: Backup[];
  restauracoes: RestauracaoGravada[];
  pedidosLgpd: PedidoGravado[];
  consentimentos: ConsentimentoGravado[];
  contratos: ContratoGravado[];
  /** Um período de rematrícula por ano letivo. */
  rematriculas: PeriodoRematricula[];
}

export const VERSAO_BANCO = 43;
const SENHA = 'demo-cca-2027';
export const usuario = (
  colaboradorId: number,
  nome: string,
  conta: string,
  cargo: Cargo,
): UsuarioSimulado => ({
  colaboradorId,
  nome,
  email: `${conta}@demo.example`,
  usuario: '',
  senha: SENHA,
  cargo,
  tentativas: 0,
  bloqueado: false,
  ativo: true,
  provisoria: false,
  senhaDesde: new Date().toISOString(),
  senhasAnteriores: [],
  ultimoAcesso: null,
  movimentos: [],
  // Os testes das outras telas marcam o tutorial como já visto.
  preferencias: {
    ...PREFERENCIAS_PADRAO,
    tutorialVisto: !!globalThis.localStorage?.getItem('CCA_TUTORIAL_VISTO'),
  },
});

const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const idiomasIniciais = (): IdiomaEnsino[] =>
  ['Inglês', 'Espanhol'].map((nome) => ({
    nome,
    niveis: nome === 'Inglês' ? ['Pre-A1', ...CEFR] : [...CEFR],
    ativo: true,
  }));
/**
 * O CEFR dos livros infantis (D132), igual ao do site. Onde a editora dá uma faixa, fica o começo
 * dela: o certificado não atesta mais do que o livro garante.
 */
const NIVEL_INFANTIL: Record<string, string> = {
  'Pippa and Pop I': 'Pre-A1',
  'Pippa and Pop II': 'Pre-A1',
  'Pippa and Pop III': 'Pre-A1',
  'Guess What I': 'Pre-A1',
  'Guess What II': 'A1',
  'Guess What III': 'A1',
  'Global Changer Starter': 'Pre-A1',
  'Global Changer I': 'A1',
  'Global Changer II': 'A2',
};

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
    { ...criterio('Workbook', 15), tarefas: true },
    criterio('Participação', 15),
  ]);
const passages = () =>
  avaliacao(12, 1, [
    criterio('Prova escrita', 50, 20),
    criterio('Prova oral', 25),
    criterio('Thematic Class', 10),
    { ...criterio('Workbook', 10), tarefas: true },
    criterio('Participação', 5),
  ]);

// Valor da prova escrita em cada unidade, informado pela escola em 28/12/2026.
const PROVAS_ESPACIO: Record<string, number[]> = {
  A1: [58, 67, 55, 40, 54, 47],
  'A2.1': [62, 55, 53, 55, 55, 51],
  'A2.2': [49, 71, 52, 44, 41, 51],
  'B1.1': [43, 43, 49, 43, 44, 65],
  'B1.2': [45, 46, 51, 56, 55, 50],
};
const MINIMO_ESPACIO = 0.4;
/**
 * Thematic Class vale sempre 20. O que sobra vai para Libro de ejercicios e Participação, em números
 * inteiros e com o libro sempre valendo mais: 22 vira 12 e 10; 13 vira 7 e 6 (escola, 30/12/2026).
 */
const THEMATIC_ESPACIO = 20;
const espacio = (volume: string): Avaliacao => ({
  // Estes livros não têm prova oral.
  ...avaliacao(6, 1, [
    criterio('Prova escrita', 0),
    criterio('Thematic Class', 0),
    { ...criterio('Libro de ejercicios', 0), tarefas: true },
    criterio('Participação', 0),
  ]),
  porProva: PROVAS_ESPACIO[volume].map((prova) => {
    const sobra = 100 - prova - THEMATIC_ESPACIO;
    const libro = Math.floor(sobra / 2) + 1;
    return [
      { pontos: prova, minimo: Math.round(prova * MINIMO_ESPACIO * 100) / 100 },
      ...[THEMATIC_ESPACIO, libro, sobra - libro].map((pontos) => ({ pontos, minimo: null })),
    ];
  }),
});

// Guess What e Global Changer, informado pela escola em 29/12/2026.
const UNIDADES_INFANTIS = 8;
const guessWhat = () =>
  avaliacao(UNIDADES_INFANTIS, 1, [
    criterio('Prova escrita', 20, 8),
    criterio('Thematic Class', 30),
    { ...criterio('Workbook', 30), tarefas: true },
    criterio('Participação', 20),
  ]);
const globalChanger = () =>
  avaliacao(UNIDADES_INFANTIS, 1, [
    criterio('Prova escrita', 60, 24),
    criterio('Thematic Class', 10),
    { ...criterio('Workbook', 20), tarefas: true },
    criterio('Participação', 10),
  ]);

/** Informado pela escola em 29/12/2026: não tem prova, então nenhum critério tem mínimo. */
const pippa = () =>
  avaliacao(9, 1, [
    criterio('Participação', 20),
    criterio('Comportamento', 40),
    { ...criterio('Workbook', 30), tarefas: true },
    criterio('Atividade extra', 10),
  ]);
/** Os três volumes em sequência, com números a partir de `id`. */
const livrosPippa = (id: number): Livro[] =>
  ['I', 'II', 'III'].map((v, i) => ({
    id: id + i,
    nome: `Pippa and Pop ${v}`,
    colecao: 'Pippa and Pop',
    idioma: 'Inglês',
    nivel: NIVEL_INFANTIL[`Pippa and Pop ${v}`],
    publico: 'INFANTIL',
    editora: '',
    descricao: '',
    paginas: null,
    proximoId: i < 2 ? id + i + 1 : null,
    disponivel: true,
    ativo: pippa(),
    rascunho: null,
  }));

/** Traz para a versão atual o que a pessoa já cadastrou na demonstração, sem recomeçar do zero. */
export function migrar(b: Banco): Banco | null {
  if (b.versao < 18 || b.versao >= VERSAO_BANCO) return null;
  if (b.versao === 18) provasDoEspacio(b);
  if (b.versao < 20) tarefasEAnotacoes(b);
  if (b.versao < 21) notaPelasTarefas(b);
  if (b.versao < 22) secretariaELivrosInfantis(b);
  if (b.versao < 23) pontosDoEspacio(b);
  if (b.versao < 24) turmasComPaises(b);
  if (b.versao < 25) comReposicoes(b);
  if (b.versao < 26) boletinsNoHistorico(b);
  if (b.versao < 27) comContratos(b);
  if (b.versao < 28) comPippa(b);
  if (b.versao < 29) comTv(b);
  if (b.versao < 30) comGerador(b);
  if (b.versao < 31) comClube(b);
  // Parte do que a escola já tinha mudado na coordenação.
  if (b.versao < 32) b.cargos.COORDENACAO_PROFESSOR = comAulas(b.cargos.COORDENACAO);
  if (b.versao < 34) comThematic(b);
  if (b.versao < 35) comPontosDaThematic(b);
  if (b.versao < 36) comSolicitacoes(b);
  if (b.versao < 37) comCriteriosEspanhol(b, Object.keys(PROVAS_ESPACIO), espacio);
  if (b.versao < 38) b.tv.idade ??= true;
  if (b.versao < 39) b.cargos.SECRETARIA.permissoes.push('materiais:pdf');
  if (b.versao < 40) {
    comNomeDeUsuario(b);
    b.falhas ??= [];
  }
  if (b.versao < 41)
    b.resolucoes ??= b.falhas.flatMap((f) => (f.resolvida ? [f.resolvida.em] : []));
  if (b.versao < 42) comNivelInfantil(b);
  if (b.versao < 43) comProximoLivro(b);
  b.versao = VERSAO_BANCO;
  return b;
}
function comProximoLivro(b: Banco): void {
  for (const p of b.pedidosLivros) p.pagamento ??= null;
  for (const u of b.usuarios)
    if (
      u.painel &&
      permissoesDe(b, u)['matriculas:editar'] &&
      !u.painel.itens.some((i) => i.id === 'proximo_livro')
    )
      u.painel.itens.unshift({ id: 'proximo_livro', tamanho: 'G' });
}
/** Só preenche o que estava em branco: nível já escolhido pela pessoa fica como está. */
function comNivelInfantil(b: Banco): void {
  const ingles = b.idiomas.find((i) => i.nome === 'Inglês');
  if (!ingles) return;
  if (!ingles.niveis.includes('Pre-A1')) ingles.niveis.unshift('Pre-A1');
  const dosNiveis = (n: string | undefined) => (n && ingles.niveis.includes(n) ? n : null);
  for (const l of b.livros)
    if (l.idioma === 'Inglês') l.nivel ??= dosNiveis(NIVEL_INFANTIL[l.nome]);
  for (const r of b.resultados)
    if (r.idioma === 'Inglês') r.nivel ??= dosNiveis(NIVEL_INFANTIL[r.livro]);
}
/** Antes, o nome de usuário da TV ficava no lugar do e-mail. */
function comNomeDeUsuario(b: Banco): void {
  for (const u of b.usuarios) {
    const tv = u.cargo === 'PAINEL';
    u.usuario = tv ? u.usuario || u.email : '';
    if (tv) u.email = '';
  }
}
/** Nomes que as turmas de exemplo tinham quando eram iguais aos das turmas da escola. */
const NOMES_ANTIGOS = ['🇨🇦 Canadá', '🇯🇵 Japão', '🇦🇺 Austrália', '', '🇲🇽 México', '', '🇮🇪 Irlanda'];
/** O gerador de documentos, as turmas da escola e os feriados da lista dela. */
function comGerador(b: Banco): void {
  const novos = [...PAISES, ['🇮🇸', 'Islândia'] as const];
  NOMES_ANTIGOS.forEach((antigo, i) => {
    const [emoji, nome] = novos[i];
    const t = b.turmas.find((x) => antigo && `${x.emoji} ${x.nome}` === antigo);
    if (t && !b.turmas.some((x) => x.nome === nome)) Object.assign(t, { emoji, nome });
  });
  completarFeriados(b.eventos);
  Object.assign(b, { materiaisPedidos: [], pedidosLivros: [] });
  for (const { permissoes } of Object.values(b.cargos)) permissoes.push(...GERADOR);
}
const GERADOR = ['gerador:ver', 'gerador:editar'];
const PEDIR = 'solicitacoes:ver';
const usuarioTv = (): UsuarioSimulado => ({
  ...usuario(PRIMEIRA_TV, 'Painel da recepção', '', 'PAINEL'),
  email: '',
  usuario: 'ccapainelrecep',
});
const DA_TV = ['tv:ver', 'champions:ver', 'champions:lancar'];
/** Quem já escolheu as permissões dos cargos mantém as suas e ganha só as novas. */
function comTv(b: Banco): void {
  Object.assign(b, tvInicial());
  exemplosDaTv(b);
  if (!b.usuarios.some((u) => u.cargo === 'PAINEL')) b.usuarios.push(usuarioTv());
  for (const cargo of ['COORDENACAO', 'SECRETARIA', 'PROFESSOR'] as const)
    b.cargos[cargo].permissoes.push(
      ...DA_TV,
      ...(cargo === 'SECRETARIA' ? ['tv:editar', 'champions:editar'] : []),
    );
}
/** Quem já cadastrou o Pippa por conta própria fica com o seu. */
function comPippa(b: Banco): void {
  if (!b.livros.some((l) => /pippa/i.test(`${l.nome} ${l.colecao}`)))
    b.livros.push(...livrosPippa(proximoId(b.livros)));
}
/** Os dados oficiais só entram onde a escola ainda não escreveu nada. */
function comContratos(b: Banco): void {
  const { instituicao: i } = b.configuracao;
  const oficial = instituicaoInicial();
  if (!i.razaoSocial && !i.cnpj)
    Object.assign(i, { razaoSocial: oficial.razaoSocial, cnpj: oficial.cnpj });
  if (!enderecoTexto(i.endereco)) i.endereco = oficial.endereco;
  b.configuracao.contrato = contratoInicial();
  const { permissoes, alcance } = b.cargos.SECRETARIA;
  if (alcance === 'TODOS' && permissoes.includes('alunos:editar'))
    permissoes.push('matriculas:ver', 'matriculas:editar');
  contratosDeExemplo(b);
}
/** O histórico já emitido fica como saiu. A turma de exemplo entra junto das que a escola já tem. */
function boletinsNoHistorico(b: Banco): void {
  for (const { conteudo: c } of b.documentos)
    if (c.tipo === 'HISTORICO') {
      c.boletins = [];
      c.livros.forEach((l) => (l.semBoletim = false));
    }
  turmaConcluida(b);
}
function comReposicoes(b: Banco): void {
  b.reposicoes = [];
  for (const { permissoes } of Object.values(b.cargos))
    if (permissoes.includes('frequencia:ver')) permissoes.push('reposicoes:marcar');
}
function tarefasEAnotacoes(b: Banco): void {
  b.anotacoes = [];
  for (const a of b.aulas) Object.assign(a, { tarefa: '', entregas: [] });
  // Quem já escolheu as permissões dos cargos mantém as suas e ganha só as novas.
  for (const cargo of ['COORDENACAO', 'PROFESSOR'] as const)
    if (b.cargos[cargo].permissoes.includes('alunos:ver'))
      b.cargos[cargo].permissoes.push(...ANOTACOES);
}
/** As tarefas antigas ficam sem unidade: não mudam nota nenhuma até o professor escolher. */
function notaPelasTarefas(b: Banco): void {
  for (const a of b.aulas) Object.assign(a, { tarefaPaginas: null, tarefaUnidade: null });
  const avaliacoes = [
    ...b.livros.flatMap((l) => [l.ativo, l.rascunho]),
    ...b.turmas.flatMap((t) => [t.avaliacao, ...t.anteriores.map((c) => c.avaliacao)]),
  ];
  for (const a of avaliacoes) {
    if (a?.criterios.some((c) => c.tarefas)) continue;
    const c = a?.criterios.find((x) => /^(workbook|libro de ejercicios)$/i.test(x.nome));
    if (c) c.tarefas = true;
  }
}
function secretariaELivrosInfantis(b: Banco): void {
  const { permissoes } = b.cargos.SECRETARIA;
  if (permissoes.includes('alunos:ver') && !permissoes.includes('anotacoes:ver'))
    permissoes.push('anotacoes:ver');
  // Só mexe no rascunho de fábrica. Quem já preencheu por conta própria fica com o seu.
  const novas: Partial<Record<string, () => Avaliacao>> = {
    'Guess What': guessWhat,
    'Global Changer': globalChanger,
  };
  for (const l of b.livros) {
    const nova = novas[l.colecao]?.();
    const r = l.ativo ? null : l.rascunho;
    if (!nova || r?.unidades !== null || r.unidadesPorProva !== null || r.criterios.length !== 1)
      continue;
    const { nome, pontos } = r.criterios[0];
    if (nome !== nova.criterios[0].nome || pontos !== nova.criterios[0].pontos) continue;
    Object.assign(l, { ativo: nova, rascunho: null });
    avaliarTurmas(b, l);
  }
}
function provasDoEspacio(b: Banco): void {
  for (const volume of Object.keys(PROVAS_ESPACIO)) {
    const livro = b.livros.find((l) => l.nome === `Espacio Joven ${volume}`);
    // Quem já definiu a avaliação por conta própria fica com a sua.
    if (!livro || livro.ativo || livro.rascunho) continue;
    livro.ativo = espacio(volume);
    avaliarTurmas(b, livro);
  }
}
/** Só troca nome e emoji de fábrica. Turma que alguém já renomeou fica como está. */
function turmasComPaises(b: Banco): void {
  const antes = [
    '🦅 Intro Tarde',
    '🦁 Interchange 1 Noite',
    '🐬 Interchange 2 Tarde',
    '🦊 Passages 1 Noite',
    '🌻 Espacio Joven Manhã',
    '🚀 Interchange 2 Noite',
  ];
  PAISES.forEach(([emoji, nome], i) => {
    const t = b.turmas.find((x) => x.id === i + 1);
    const livre = !b.turmas.some((x) => x.nome === nome);
    if (t && livre && `${t.emoji} ${t.nome}` === antes[i]) Object.assign(t, { emoji, nome });
  });
}
/** O que sobra da prova deixou de ser dividido pelo professor: a escola fixou os pontos. */
function pontosDoEspacio(b: Banco): void {
  for (const volume of Object.keys(PROVAS_ESPACIO)) {
    const nova = espacio(volume);
    // Só a avaliação de fábrica, com os três critérios nas mãos do professor. Se a escola mexeu, fica.
    const deFabrica = (a: Avaliacao | null): a is Avaliacao =>
      !!a?.porProva &&
      a.criterios.map((c) => c.nome).join() === nova.criterios.map((c) => c.nome).join() &&
      a.criterios.every((c, i) => !!c.livre === i > 0) &&
      a.porProva.length === nova.porProva!.length &&
      a.porProva.every(
        ([p], i) =>
          p.pontos === nova.porProva![i][0].pontos && p.minimo === nova.porProva![i][0].minimo,
      );
    const livro = b.livros.find((l) => l.nome === `Espacio Joven ${volume}`);
    if (!livro) continue;
    if (deFabrica(livro.ativo))
      livro.ativo = { ...espacio(volume), versao: livro.ativo.versao + 1 };
    for (const t of b.turmas) {
      const atual = t.avaliacao;
      if (t.livroId !== livro.id || t.situacao !== 'ATIVA' || t.fechamento.finalizada) continue;
      if (!deFabrica(atual)) continue;
      const provas = lacunas(nova.unidades, nova.unidadesPorProva);
      // Unidade que já tem nota em um critério dividido fica com a divisão que o professor fez.
      const comNota = (prova: string) =>
        b.avaliacoes.some(
          (a) =>
            a.turmaId === t.id &&
            a.ciclo === t.ciclo &&
            a.prova === prova &&
            a.criterio !== nova.criterios[0].nome &&
            b.notas.some((n) => n.avaliacaoId === a.id),
        );
      t.avaliacao = {
        ...espacio(volume),
        versao: atual.versao + 1,
        porProva: nova.porProva!.map((linha, i) =>
          structuredClone(comNota(provas[i]) ? atual.porProva![i] : linha),
        ),
      };
    }
  }
}
/** Turmas que já estavam no livro, sem avaliação, passam a ter a que ele ganhou. */
function avaliarTurmas(b: Banco, livro: Livro): void {
  for (const t of b.turmas)
    if (t.livroId === livro.id && t.situacao === 'ATIVA')
      t.avaliacao ??= structuredClone(livro.ativo);
}

function livrosIniciais(): Livro[] {
  const livro = (id: number, nome: string, colecao: string, resto: Partial<Livro>): Livro => ({
    id,
    nome,
    colecao,
    idioma: 'Inglês',
    nivel: NIVEL_INFANTIL[nome] ?? null,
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
        ativo: guessWhat(),
      }),
    ),
    ...['Starter', 'I', 'II'].map((v, i) =>
      livro([8, 12, 13][i], `Global Changer ${v}`, 'Global Changer', {
        publico: 'INFANTIL',
        proximoId: [12, 13, null][i],
        ativo: globalChanger(),
      }),
    ),
    ...['A1', 'A2.1', 'A2.2', 'B1.1', 'B1.2'].map((v, i) =>
      livro([9, 14, 15, 16, 17][i], `Espacio Joven ${v}`, 'Espacio Joven', {
        idioma: 'Espanhol',
        nivel: v.slice(0, 2),
        proximoId: [14, 15, 16, 17, null][i],
        ativo: espacio(v),
      }),
    ),
    ...livrosPippa(18),
  ];
}

const anotacoesIniciais = (): AnotacaoGravada[] => {
  const ha = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString();
  const nota = (id: number, autorId: number, dias: number, texto: string): AnotacaoGravada => ({
    id,
    alunoId: 1,
    autorId,
    texto,
    em: ha(dias),
    editadaEm: null,
  });
  return [
    nota(1, 1, 12, 'Participa bem da conversação. Precisa de apoio na escrita.'),
    nota(2, 5, 5, 'Conversa com a família: vão reservar um horário fixo para a tarefa de casa.'),
  ];
};

/** Só as pessoas e turmas fictícias, com situações variadas para testar as regras. */
export const bancoDeExemplos = (): Banco => {
  const pessoas = pessoasIniciais();
  const livros = livrosIniciais();
  const turmas = turmasIniciais(pessoas.alunos, pessoas.equipe);
  for (const t of turmas)
    t.avaliacao = structuredClone(livros.find((l) => l.id === t.livroId)!.ativo);
  const b: Banco = {
    versao: VERSAO_BANCO,
    falhas: [],
    resolucoes: [],
    sessao: null,
    ...segurancaInicial(),
    backups: backupsIniciais(),
    restauracoes: [],
    pedidosLgpd: [],
    consentimentos: [],
    ...tvInicial(),
    usuarios: [
      usuario(4, 'Helena Prado', 'direcao', 'DIRECAO'),
      usuario(5, 'Marcos Teles', 'coordenacao', 'COORDENACAO'),
      usuario(6, 'Lívia Rocha', 'secretaria', 'SECRETARIA'),
      usuario(1, 'Daniel Nunes', 'professor', 'PROFESSOR'),
      usuarioTv(),
    ],
    livros,
    ...pessoas,
    turmas,
    ...aulasIniciais({ turmas, equipe: pessoas.equipe }),
    planos: planosIniciais({ turmas, livros, equipe: pessoas.equipe }),
    ...notasIniciais(turmas),
    alteracoes: [],
    observacoes: [],
    anotacoes: anotacoesIniciais(),
    // O ano inteiro, para a demonstração funcionar em qualquer data.
    anos: [0, 1].map((n) => {
      const ano = new Date().getFullYear() + n;
      return { ano, inicio: `${ano}-01-01`, fim: `${ano}-12-31` };
    }),
    eventos: eventosIniciais(),
    arquivos: [],
    comunicados: comunicadosIniciais({ id: 4, nome: 'Helena Prado' }),
    notificacoes: [],
    resultados: resultadosIniciais(pessoas.alunos, livros),
    documentos: [],
    contratos: [],
    materiaisPedidos: [],
    pedidosLivros: [],
    rematriculas: [],
    thematics: [],
    solicitacoes: [],
    fotos: [],
    parametros: { ...REGRAS_PADRAO },
    cargos: structuredClone(CARGOS_PADRAO),
    configuracao: configuracaoInicial(),
    idiomas: idiomasIniciais(),
    mudancas: [],
  };
  turmaConcluida(b);
  contratosDeExemplo(b);
  exemplosDaTv(b);
  return b;
};
/** Só as turmas e os professores da escola, sem nada inventado. */
export const bancoDaEscola = (): Banco => soDaEscola(bancoDeExemplos(), bancoDeExemplos());
/** O que o link de teste abre: o da escola e uma turma de teste por livro. */
export const bancoInicial = (): Banco =>
  paginasDeTeste(thematicsDeTeste(comTurmasDeTeste(bancoDaEscola())));

const ANOTACOES = ['anotacoes:ver', 'anotacoes:escrever'];
const CONSULTA_ACADEMICA = ['alunos', 'turmas', 'horarios', 'frequencia', 'avaliacoes'];
const consulta = (...modulos: string[]) =>
  [...modulos, 'materiais', 'calendario', 'comunicados', 'mural', 'tv'].map((m) => `${m}:ver`);

const COORDENACAO: RegraCargo = {
  alcance: 'TODOS',
  permissoes: [
    ...consulta(...CONSULTA_ACADEMICA, 'professores', 'planejamento', 'relatorios'),
    ...ANOTACOES,
    'meta:editar',
    'reposicoes:marcar',
    'champions:ver',
    'champions:lancar',
    'clube:ver',
    'clube:marcar',
    'thematic:ver',
    'thematic:marcar',
    'calendario:editar',
    'fechamento:revisar',
    'notas:reabrir',
    'notas:lancar',
    'boletim:observar',
    'chamada:aprovar',
    'planejamento:comentar',
    'ausencias:registrar',
    'materiais:editar',
    ...GERADOR,
    PEDIR,
  ],
};
/** A mesma coordenação, com o que é de quem dá aula (só nas próprias turmas). */
const comAulas = (r: RegraCargo): RegraCargo => ({
  alcance: r.alcance,
  permissoes: [...new Set([...r.permissoes, 'planejamento:ver', ...DE_QUEM_DA_AULA])],
});
/** Ponto de partida de cada cargo. A direção pode mudar em Usuários e permissões. */
export const CARGOS_PADRAO: Record<CargoEditavel, RegraCargo> = {
  COORDENACAO,
  COORDENACAO_PROFESSOR: comAulas(COORDENACAO),
  SECRETARIA: {
    alcance: 'TODOS',
    permissoes: [
      ...consulta(...CONSULTA_ACADEMICA, 'professores', 'funcionarios', 'documentos', 'relatorios'),
      'anotacoes:ver',
      'comunicados:editar',
      'tv:editar',
      'champions:editar',
      'alunos:editar',
      'matriculas:ver',
      'matriculas:editar',
      'turmas:editar',
      'professores:editar',
      'funcionarios:editar',
      'ausencias:registrar',
      'calendario:editar',
      'faltas:justificar',
      'reposicoes:marcar',
      'champions:ver',
      'champions:lancar',
      'clube:ver',
      'clube:marcar',
      'thematic:ver',
      'thematic:marcar',
      'materiais:editar',
      'materiais:pdf',
      ...GERADOR,
      PEDIR,
    ],
  },
  PROFESSOR: {
    alcance: 'PROPRIAS_TURMAS',
    permissoes: [
      ...consulta(...CONSULTA_ACADEMICA, 'planejamento'),
      ...ANOTACOES,
      'meta:editar',
      'chamada:registrar',
      'planejamento:editar',
      'notas:lancar',
      'boletim:observar',
      'faltas:justificar',
      'reposicoes:marcar',
      'champions:ver',
      'champions:lancar',
      'clube:ver',
      'clube:marcar',
      'thematic:ver',
      'thematic:marcar',
      ...GERADOR,
      PEDIR,
    ],
  },
};

/** O que a pessoa pode fazer agora, pelo cargo dela. */
export const permissoesDe = (b: Banco, { cargo }: { cargo: Cargo }): Record<string, Escopo> =>
  expandir(cargo, acessoTotal(cargo) || cargo === 'PAINEL' ? undefined : b.cargos[cargo]);
