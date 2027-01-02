import {
  AcaoAuditada,
  CampoAuditado,
  RegistroAuditoria,
  ValorAuditado,
} from '../app/features/seguranca/modelos';
import { RELATORIOS } from '../app/features/relatorios/modelos';
import { alertar, aparelhoAtual, proximoId } from './acessos';
import type { Banco, UsuarioSimulado } from './dados';

/** De quem é o registro. O nome é buscado na hora de mostrar, e some junto com a anonimização. */
interface Pessoa {
  tipo: 'alunos' | 'responsaveis' | 'equipe';
  id: number;
}
export interface AuditoriaGravada extends Omit<RegistroAuditoria, 'registro'> {
  pessoa: Pessoa | null;
  texto: string;
}

type Item = Record<string, unknown>;
interface Colecao {
  modulo: string | ((x: Item) => string);
  chave?: (x: Item) => string;
  pessoa?: (x: Item) => Pessoa;
  texto?: (b: Banco, x: Item) => string;
  rota?: (x: Item) => string;
  ignora?: string[];
}

const n = (v: unknown) => Number(v);
const turma = (b: Banco, id: unknown) => b.turmas.find((t) => t.id === id)?.nome ?? '';
const aluno = (x: Item): Pessoa => ({ tipo: 'alunos', id: n(x['alunoId']) });
const daTurma = (b: Banco, x: Item) =>
  [turma(b, x['turmaId']), x['data']].filter(Boolean).join(' · ');
const nome = (_: Banco, x: Item) => String(x['nome'] ?? x['titulo'] ?? '');
const aulaRota = (parte: string) => (x: Item) => `/${parte}/${x['turmaId']}/${x['data']}`;

/** Tudo o que se audita. Coleção nova no banco precisa entrar aqui ou em `FORA`: um teste confere. */
export const COLECOES: Record<string, Colecao> = {
  alunos: {
    modulo: 'alunos',
    pessoa: (x) => ({ tipo: 'alunos', id: n(x['id']) }),
    rota: (x) => `/alunos/${x['id']}`,
  },
  responsaveis: {
    modulo: 'alunos',
    pessoa: (x) => ({ tipo: 'responsaveis', id: n(x['id']) }),
    rota: (x) => `/alunos/responsaveis/${x['id']}`,
  },
  equipe: {
    modulo: (x) => String(x['tipo']),
    pessoa: (x) => ({ tipo: 'equipe', id: n(x['id']) }),
    rota: (x) => `/${x['tipo']}/${x['id']}`,
  },
  usuarios: {
    modulo: 'usuarios',
    chave: (x) => String(x['colaboradorId']),
    pessoa: (x) => ({ tipo: 'equipe', id: n(x['colaboradorId']) }),
    // Os erros de senha já ficam no registro de acessos.
    ignora: ['tentativas', 'nome'],
    rota: (x) => `/usuarios/${x['colaboradorId']}`,
  },
  livros: { modulo: 'materiais', texto: nome, rota: (x) => `/materiais/${x['id']}` },
  turmas: { modulo: 'turmas', texto: nome, rota: (x) => `/turmas/${x['id']}` },
  aulas: {
    modulo: 'frequencia',
    chave: (x) => `${x['turmaId']}-${x['ciclo']}-${x['data']}`,
    texto: daTurma,
    rota: aulaRota('frequencia'),
  },
  correcoes: { modulo: 'frequencia', texto: daTurma, rota: aulaRota('frequencia') },
  reposicoes: {
    modulo: 'frequencia',
    pessoa: aluno,
    texto: (b, x) => [turma(b, x['turmaId']), x['dataFalta']].join(' · '),
    rota: () => '/frequencia/reposicoes',
  },
  planos: {
    modulo: 'planejamento',
    chave: (x) => `${x['turmaId']}-${x['data']}`,
    texto: daTurma,
    rota: aulaRota('planejamento'),
  },
  avaliacoes: {
    modulo: 'avaliacoes',
    texto: (b, x) => `${turma(b, x['turmaId'])} · ${x['prova']}`,
    rota: (x) => `/avaliacoes/${x['turmaId']}`,
  },
  notas: {
    modulo: 'avaliacoes',
    chave: (x) => `${x['avaliacaoId']}-${x['alunoId']}`,
    pessoa: aluno,
    texto: (b, x) => {
      const a = b.avaliacoes.find((y) => y.id === x['avaliacaoId']) as unknown as Item | undefined;
      return a ? `${turma(b, a['turmaId'])} · ${a['prova']} · ${a['nome'] ?? a['criterio']}` : '';
    },
  },
  observacoes: {
    modulo: 'avaliacoes',
    pessoa: aluno,
    texto: (b, x) => turma(b, x['turmaId']),
  },
  anotacoes: {
    modulo: 'alunos',
    pessoa: aluno,
    rota: (x) => `/alunos/${x['alunoId']}`,
  },
  resultados: {
    modulo: 'avaliacoes',
    chave: (x) => `${x['alunoId']}-${x['turmaId']}-${x['ciclo']}`,
    pessoa: aluno,
    texto: (_, x) => String(x['livro']),
  },
  anos: { modulo: 'avaliacoes', chave: (x) => String(x['ano']), texto: (_, x) => String(x['ano']) },
  eventos: { modulo: 'calendario', texto: nome, rota: (x) => `/calendario/${x['id']}` },
  comunicados: { modulo: 'comunicados', texto: nome, rota: (x) => `/comunicados/${x['id']}` },
  arquivos: { modulo: 'arquivos', texto: nome },
  documentos: {
    modulo: 'documentos',
    pessoa: (x) => ({ tipo: 'alunos', id: n((x['aluno'] as Item)['id']) }),
    texto: (_, x) => String(x['numero']),
    rota: (x) => `/documentos/${x['id']}`,
  },
  contratos: {
    modulo: 'matriculas',
    pessoa: aluno,
    texto: (_, x) => String(x['numero']),
    rota: (x) => `/matriculas/${x['id']}`,
  },
  rematriculas: {
    modulo: 'matriculas',
    chave: (x) => String(x['ano']),
    texto: (_, x) => String(x['ano']),
    rota: () => '/matriculas',
  },
  materiaisPedidos: { modulo: 'gerador', texto: nome, rota: () => '/gerador' },
  pedidosLivros: {
    modulo: 'gerador',
    pessoa: aluno,
    texto: (b, x) => b.livros.find((l) => l.id === x['livroId'])?.nome ?? '',
    rota: () => '/gerador',
  },
  avisosTv: { modulo: 'tv', texto: () => '', rota: () => '/paineis' },
  championsCriterios: { modulo: 'champions', texto: nome, rota: () => '/champions' },
  championsPontos: {
    modulo: 'champions',
    texto: (b, x) => `${b.turmas.find((t) => t.id === x['turmaId'])?.nome} · ${x['semana']}`,
    rota: () => '/champions',
  },
  encontros: {
    modulo: 'clube',
    texto: (_, x) => [x['data'], x['tema']].filter(Boolean).join(' · '),
    rota: (x) => `/conversation-club/${x['id']}`,
  },
  solicitacoes: {
    modulo: 'solicitacoes',
    texto: (b, x) =>
      [b.livros.find((l) => l.id === x['livroId'])?.nome, x['prova'], x['paginas'], x['assunto']]
        .filter(Boolean)
        .join(' · '),
    // As mensagens e as situações já dizem quem e quando no próprio pedido.
    ignora: ['historico'],
    rota: (x) => `/solicitacoes/${x['id']}`,
  },
  thematics: {
    modulo: 'thematic',
    texto: (b, x) => [turma(b, x['turmaId']), x['data'], x['tema']].filter(Boolean).join(' · '),
    // As notas têm registro próprio, por aluno.
    ignora: ['notas', 'ciclo', 'pontos'],
    rota: (x) => `/thematic-class/${x['id']}`,
  },
  fotos: {
    modulo: 'fotos',
    chave: (x) => `${x['dono']}-${x['id']}`,
    pessoa: (x) => ({ tipo: x['dono'] as Pessoa['tipo'], id: n(x['id']) }),
  },
  backups: { modulo: 'seguranca', texto: (_, x) => `Backup ${x['id']}` },
  restauracoes: { modulo: 'seguranca', texto: (_, x) => `Backup ${x['backupId']}` },
  pedidosLgpd: {
    modulo: 'seguranca',
    pessoa: (x) => x['titular'] as Pessoa,
    texto: () => 'LGPD',
    rota: (x) => `/seguranca/lgpd/${x['id']}`,
  },
  consentimentos: { modulo: 'fotos', pessoa: aluno },
  idiomas: { modulo: 'configuracoes', chave: (x) => String(x['nome']), texto: nome },
};
/** Objetos únicos: cada chave de primeiro nível é um registro. */
const UNICOS: Record<string, string> = {
  parametros: 'configuracoes',
  configuracao: 'configuracoes',
  cargos: 'usuarios',
  tv: 'tv',
};
/** Registros técnicos, avisos pessoais, contadores e o próprio histórico. */
export const FORA = [
  'versao',
  'proximoAluno',
  'alteracoes',
  'notificacoes',
  'mudancas',
  'sessao',
  'sessaoId',
  'sessoes',
  'acessos',
  'alertas',
  'falhas',
  'resolucoes',
  'auditoria',
  'codigoPendente',
];
export const UNICOS_NOMES = Object.keys(UNICOS);

/** Mudam sozinhos ou já dizem quem e quando em outro lugar. */
export const IGNORADOS = new Set(
  'id codigo em por autorId movimentos versao colaboradorId ultimoAcesso senhaDesde senhasAnteriores preferencias painel avisosDesligados editadaEm edicoes leituras'.split(
    ' ',
  ),
);
/** Só se diz que mudou: endereço, saúde, texto livre sobre a pessoa ou segredo. */
const OCULTOS = new Set(
  'senha doisFatores endereco nascimento observacao justificativa motivo conteudo ausencias logo texto solicitante detalhe resposta titular'.split(
    ' ',
  ),
);
const mascarado: Record<string, (v: string) => string> = {
  cpf: (v) => `•••.•••.•••-${v.slice(-2)}`,
  telefone: (v) => `••••-••${v.slice(-2)}`,
  email: (v) => v.replace(/^(.).*@/, '$1•••@'),
};

/** Listas em texto curto. Alunos aparecem pelo código, que não identifica fora do sistema. */
const codigo = (b: Banco, id: unknown) =>
  b.alunos.find((a) => a.id === id)?.codigo ?? `#${String(id)}`;
const LISTAS: Record<string, (b: Banco, x: Item) => string | null> = {
  vinculos: (b, x) => (x['fim'] ? null : codigo(b, x['alunoId'])),
  presencas: (b, x) => `${codigo(b, x['alunoId'])}: ${x['situacao']}`,
  entregas: (b, x) => `${codigo(b, x['alunoId'])}: ${x['situacao']}`,
  tentativas: (_, x) => String(x['valor']),
};
const REFERENCIAS: Record<string, (b: Banco, id: unknown) => string | undefined> = {
  livroId: (b, id) => b.livros.find((l) => l.id === id)?.nome,
  professorId: (b, id) => b.equipe.find((c) => c.id === id)?.nome,
  proximoId: (b, id) => b.livros.find((l) => l.id === id)?.nome,
};

const objeto = (v: unknown): v is Item => !!v && typeof v === 'object' && !Array.isArray(v);
const vazio = (v: unknown) =>
  v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);

function lista(b: Banco, campo: string, v: unknown): string[] | null {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) return null;
  if (campo === 'alunoIds') return v.map((x) => codigo(b, x));
  if (v.every((x) => typeof x !== 'object')) return v.map(String);
  const f = LISTAS[campo];
  return f ? v.map((x) => f(b, x as Item)).filter((x) => x !== null) : null;
}

function comparar(b: Banco, campo: string, de: unknown, para: unknown): CampoAuditado | null {
  if (JSON.stringify(de) === JSON.stringify(para) || (vazio(de) && vazio(para))) return null;
  const oculto: CampoAuditado = { campo, de: null, para: null, oculto: true };
  if (OCULTOS.has(campo)) return oculto;
  const simples = (v: unknown) => v === undefined || v === null || typeof v !== 'object';
  if (simples(de) && simples(para)) {
    const valor = (v: unknown): ValorAuditado => {
      if (vazio(v)) return null;
      if (mascarado[campo]) return mascarado[campo](String(v));
      return (REFERENCIAS[campo]?.(b, v) ?? v) as ValorAuditado;
    };
    const texto = [valor(de), valor(para)];
    return texto.some((v) => String(v ?? '').length > 120)
      ? oculto
      : { campo, de: texto[0], para: texto[1] };
  }
  const [x, y] = [lista(b, campo, de), lista(b, campo, para)];
  if (!x || !y) return oculto;
  // Só o que saiu e o que entrou; a lista inteira esconderia a mudança.
  const saiu = x.filter((v) => !y.includes(v));
  const entrou = y.filter((v) => !x.includes(v));
  return saiu.length || entrou.length
    ? { campo, de: saiu.join(', ') || null, para: entrou.join(', ') || null }
    : null;
}

function campos(b: Banco, de: Item, para: Item, ignora: string[] = []): CampoAuditado[] {
  return [...new Set([...Object.keys(de), ...Object.keys(para)])]
    .filter((c) => !IGNORADOS.has(c) && !ignora.includes(c))
    .flatMap((c) => comparar(b, c, de[c], para[c]) ?? []);
}

/** Anonimizar não pode deixar os dados antigos aqui: fica só o fato. */
const diferencas = (b: Banco, de: Item, para: Item, ignora?: string[]): CampoAuditado[] =>
  para['anonimizado'] && !de['anonimizado']
    ? [{ campo: 'anonimizado', de: false, para: true }]
    : campos(b, de, para, ignora);

/** A foto do banco antes da gravação, sem o que não se compara. */
export function fotografar(b: Banco): Partial<Banco> {
  const parte = Object.fromEntries(Object.entries(b).filter(([k]) => !FORA.includes(k)));
  return structuredClone(parte) as Partial<Banco>;
}

const MAX_REGISTROS = 500;
type Novo = Pick<AuditoriaGravada, 'acao' | 'modulo' | 'pessoa' | 'texto' | 'rota' | 'campos'>;
export function gravarAuditoria(b: Banco, u: UsuarioSimulado, r: Novo): void {
  b.auditoria.push({
    ...r,
    id: proximoId(b.auditoria),
    em: new Date().toISOString(),
    por: u.nome,
    cargo: u.cargo,
    aparelho: aparelhoAtual(),
  });
  b.auditoria = b.auditoria.slice(-MAX_REGISTROS);
}

/** Compara o banco com a foto de antes e registra cada diferença. Nenhum módulo precisa lembrar de auditar. */
export function auditar(b: Banco, antes: Partial<Banco>, u: UsuarioSimulado): void {
  const tudo = b as unknown as Record<string, unknown>;
  const velho = antes as Record<string, unknown>;
  for (const [parte, c] of Object.entries(COLECOES)) {
    const chave = c.chave ?? ((x: Item) => String(x['id']));
    const mapa = (l: unknown) => new Map((l as Item[]).map((x) => [chave(x), x]));
    const [de, para] = [mapa(velho[parte]), mapa(tudo[parte])];
    for (const k of new Set([...de.keys(), ...para.keys()])) {
      const [x, y] = [de.get(k), para.get(k)];
      const acao: AcaoAuditada = !x ? 'CRIOU' : !y ? 'EXCLUIU' : 'ALTEROU';
      // Na criação e na exclusão basta o registro; os campos estão nele ou deixaram de existir.
      const mudou = x && y ? diferencas(b, x, y, c.ignora) : [];
      if (acao === 'ALTEROU' && !mudou.length) continue;
      const item = (y ?? x)!;
      gravarAuditoria(b, u, {
        acao,
        modulo: typeof c.modulo === 'string' ? c.modulo : c.modulo(item),
        pessoa: c.pessoa?.(item) ?? null,
        texto: c.texto?.(b, item) ?? '',
        rota: y ? (c.rota?.(y) ?? null) : null,
        campos: parte === 'fotos' ? [] : mudou,
      });
    }
  }
  for (const [parte, modulo] of Object.entries(UNICOS)) {
    const [de, para] = [velho[parte] as Item, tudo[parte] as Item];
    const grupos = Object.values(para).every(objeto) ? Object.keys(para) : [''];
    for (const g of grupos) {
      const mudou = campos(b, (g ? de[g] : de) as Item, (g ? para[g] : para) as Item);
      if (mudou.length)
        gravarAuditoria(b, u, {
          acao: 'ALTEROU',
          modulo,
          pessoa: null,
          texto: g || (modulo === 'tv' ? '' : 'regras'),
          rota:
            modulo === 'usuarios'
              ? `/usuarios/permissoes/${g}`
              : modulo === 'tv'
                ? '/paineis'
                : `/configuracoes/${g || 'regras'}`,
          campos: mudou,
        });
    }
  }
}

// ───────────── Consultas a dados pessoais ─────────────

const FICHAS: [RegExp, (id: number, tipo: string) => Omit<Novo, 'acao' | 'campos'>][] = [
  [
    /^GET \/api\/(alunos)\/(\d+)$/,
    (id) => ({
      modulo: 'alunos',
      pessoa: { tipo: 'alunos', id },
      texto: '',
      rota: `/alunos/${id}`,
    }),
  ],
  [
    /^GET \/api\/(responsaveis)\/(\d+)$/,
    (id) => ({
      modulo: 'alunos',
      pessoa: { tipo: 'responsaveis', id },
      texto: '',
      rota: `/alunos/responsaveis/${id}`,
    }),
  ],
  [
    /^GET \/api\/(professores|funcionarios)\/(\d+)$/,
    (id, tipo) => ({
      modulo: tipo,
      pessoa: { tipo: 'equipe', id },
      texto: '',
      rota: `/${tipo}/${id}`,
    }),
  ],
];
const INTERVALO = 10 * 60_000;
const MAX_CONSULTAS = 40;

/** Abrir a ficha de alguém ou gerar um relatório também deixa rastro. */
export function auditarConsulta(b: Banco, chamada: string, u: UsuarioSimulado): void {
  const relatorio = /^POST \/api\/relatorios\/(\w+)$/.exec(chamada)?.[1];
  let r: Omit<Novo, 'acao' | 'campos'> | null = null;
  if (relatorio && RELATORIOS.some((x) => x.id === relatorio))
    r = {
      modulo: 'relatorios',
      pessoa: null,
      texto: relatorio,
      rota: `/relatorios/${relatorio}`,
    };
  for (const [exp, montar] of FICHAS) {
    const m = exp.exec(chamada);
    if (m) r = montar(Number(m[2]), m[1]);
  }
  // O contrato tem CPF, endereço e valores; a cópia assinada também.
  const contrato = /^GET \/api\/(matriculas|arquivos)\/(\d+)$/.exec(chamada);
  if (contrato) {
    const id = Number(contrato[2]);
    const c = b.contratos.find((x) =>
      contrato[1] === 'matriculas' ? x.id === id : x.anexoIds.includes(id),
    );
    if (c)
      r = {
        modulo: 'matriculas',
        pessoa: { tipo: 'alunos', id: c.alunoId },
        texto: c.numero,
        rota: `/matriculas/${c.id}`,
      };
  }
  if (!r) return;
  const recentes = b.auditoria.filter(
    (x) => x.acao === 'CONSULTOU' && x.por === u.nome && Date.now() - Date.parse(x.em) < INTERVALO,
  );
  // Voltar à mesma ficha em seguida é a mesma consulta.
  if (recentes.some((x) => x.rota === r.rota)) return;
  gravarAuditoria(b, u, { ...r, acao: 'CONSULTOU', campos: [] });
  if (recentes.length + 1 >= MAX_CONSULTAS)
    alertar(b, 'MUITAS_CONSULTAS', { nome: u.nome }, '/seguranca/auditoria');
}

function rotulo(b: Banco, x: AuditoriaGravada): string {
  const p = x.pessoa;
  const pessoa = p && b[p.tipo].find((y) => y.id === p.id);
  const cod = pessoa && 'codigo' in pessoa ? ` (${pessoa.codigo})` : '';
  return [pessoa ? `${pessoa.nome}${cod}` : '', x.texto].filter(Boolean).join(' · ');
}
export const listarAuditoria = (b: Banco): RegistroAuditoria[] =>
  b.auditoria
    .map(({ pessoa, texto, ...r }) => ({
      ...r,
      registro: rotulo(b, { ...r, pessoa, texto }),
    }))
    .reverse();
