import { type Banco, type ColaboradorGravado, usuario } from './dados';
import { novoProfessor, turmasDaEscola } from './turmas-escola';

/** As três contas de acesso continuam, com nome de função no lugar do nome inventado. */
const NOMES: Record<string, string> = {
  'Helena Prado': 'Direção CCA',
  'Marcos Teles': 'Coordenação CCA',
  'Lívia Rocha': 'Secretaria CCA',
};
const CONTA_PROFESSOR = 'professor@demo.example';
const PROFESSOR = 'Amanda';

/** Troca os exemplos pelas turmas e professores da escola. Usado na primeira vez e em quem já usava. */
export function soDaEscola(b: Banco, exemplos: Banco): Banco {
  const saiu = tirarExemplos(b, exemplos);
  turmasDaEscola(b);
  contas(b, saiu);
  contaCoordenadorProfessor(b);
  contaAdministrador(b);
  return trocarNomes(b);
}

/**
 * Tira as pessoas, turmas e registros inventados, e tudo que é deles.
 * Reconhece pelo nome original: o que a equipe cadastrou ou renomeou fica.
 */
function tirarExemplos(b: Banco, ex: Banco): Set<number> {
  const mesmo = <T extends { id: number; nome: string }>(lista: T[]) => {
    const nomes = new Map(lista.map((x) => [x.id, x.nome]));
    return (x: { id: number; nome: string }) => nomes.get(x.id) === x.nome;
  };
  const doExemplo = new Set(ex.turmas.map((t) => `${t.emoji} ${t.nome}`));
  const alunos = new Set(b.alunos.filter(mesmo(ex.alunos)).map((a) => a.id));
  const turmas = new Set(
    b.turmas.filter((t) => doExemplo.has(`${t.emoji} ${t.nome}`)).map((t) => t.id),
  );
  const fica = (x: { alunoId?: number; turmaId?: number }) =>
    !alunos.has(x.alunoId!) && !turmas.has(x.turmaId!);

  b.alunos = b.alunos.filter((a) => !alunos.has(a.id));
  if (!b.alunos.length) b.proximoAluno = 1;
  const ligados = new Set(b.alunos.flatMap((a) => a.responsaveis.map((r) => r.responsavelId)));
  const responsaveis = new Set(
    b.responsaveis.filter((r) => !ligados.has(r.id) && mesmo(ex.responsaveis)(r)).map((r) => r.id),
  );
  b.responsaveis = b.responsaveis.filter((r) => !responsaveis.has(r.id));

  b.turmas = b.turmas.filter((t) => !turmas.has(t.id));
  for (const t of b.turmas)
    for (const c of [t, ...t.anteriores]) c.vinculos = c.vinculos.filter(fica);
  b.aulas = b.aulas.filter(fica);
  for (const a of b.aulas) {
    a.presencas = a.presencas.filter(fica);
    a.entregas = a.entregas.filter(fica);
  }
  b.correcoes = b.correcoes.filter(fica);
  for (const c of b.correcoes) c.mudancas = c.mudancas.filter(fica);
  b.reposicoes = b.reposicoes.filter(fica);
  b.planos = b.planos.filter(fica);
  b.avaliacoes = b.avaliacoes.filter(fica);
  const avaliacoes = new Set(b.avaliacoes.map((a) => a.id));
  b.notas = b.notas.filter((n) => fica(n) && avaliacoes.has(n.avaliacaoId));
  b.alteracoes = b.alteracoes.filter((n) => fica(n) && avaliacoes.has(n.avaliacaoId));
  b.observacoes = b.observacoes.filter(fica);
  b.anotacoes = b.anotacoes.filter(fica);
  b.resultados = b.resultados.filter(fica);
  b.documentos = b.documentos.filter((d) => !alunos.has(d.aluno.id));
  b.consentimentos = b.consentimentos.filter(fica);
  b.contratos = b.contratos.filter(fica);
  b.pedidosLivros = b.pedidosLivros.filter(fica);
  b.championsPontos = b.championsPontos.filter(fica);
  for (const p of b.championsPontos) p.alunoIds = p.alunoIds.filter((id) => !alunos.has(id));

  const encontros = new Set(ex.encontros.map((e) => `${e.data} ${e.tema}`));
  b.encontros = b.encontros.filter((e) => !encontros.has(`${e.data} ${e.tema}`));
  for (const e of b.encontros) {
    e.presentes = e.presentes.filter(fica);
    e.vencedores = e.vencedores.filter((id) => !alunos.has(id));
  }

  const equipe = tirarProfessores(b, mesmo(ex.equipe));
  const pessoa = (tipo: string, id: number) =>
    ({ alunos, responsaveis, equipe })[tipo]?.has(id) ?? false;
  b.fotos = b.fotos.filter((f) => !pessoa(f.dono, f.id));
  b.pedidosLgpd = b.pedidosLgpd.filter((p) => !pessoa(p.titular.tipo, p.titular.id));
  b.auditoria = b.auditoria.filter((a) => !a.pessoa || !pessoa(a.pessoa.tipo, a.pessoa.id));

  avisosEAcessos(b, ex, turmas, equipe);
  // O total de páginas era um palpite. Volta a ficar em branco até a escola informar.
  for (const l of b.livros)
    if (l.paginas !== null && ex.livros.some((x) => x.id === l.id && x.paginas === l.paginas))
      l.paginas = null;
  return equipe;
}

/** Quem dá aula em uma turma que ficou permanece. */
function tirarProfessores(b: Banco, doExemplo: (c: ColaboradorGravado) => boolean): Set<number> {
  const usados = new Set([
    ...b.turmas.flatMap((t) => [
      t.professorId,
      ...t.anteriores.map((c) => c.professorId),
      ...t.substituicoes.flatMap((s) => [s.titularId, s.substitutoId]),
    ]),
    ...b.avaliacoes.map((a) => a.professorId),
    ...b.reposicoes.map((r) => r.professorId),
    ...b.encontros.map((e) => e.professorId),
  ]);
  const saem = b.equipe.filter(
    (c) => c.tipo === 'professores' && doExemplo(c) && !usados.has(c.id),
  );
  const ids = new Set(saem.map((c) => c.id));
  b.equipe = b.equipe.filter((c) => !ids.has(c.id));
  for (const c of b.equipe)
    if (doExemplo(c) && c.nome in NOMES)
      Object.assign(c, {
        nascimento: '',
        telefone: '',
        email: '',
        admissao: '',
        endereco: Object.fromEntries(Object.keys(c.endereco).map((k) => [k, ''])),
      });
  return ids;
}

function avisosEAcessos(b: Banco, ex: Banco, turmas: Set<number>, equipe: Set<number>): void {
  const eventos = new Set(
    ex.eventos.filter((e) => !['FERIADO', 'RECESSO'].includes(e.tipo)).map((e) => e.titulo),
  );
  b.eventos = b.eventos.filter((e) => {
    const ficam = e.turmaIds.filter((id) => !turmas.has(id));
    // Sem nenhuma turma o evento passaria a ser de toda a escola.
    const vazio = e.turmaIds.length > 0 && !ficam.length;
    e.turmaIds = ficam;
    return !vazio && !eventos.has(e.titulo);
  });
  const comunicados = new Set(ex.comunicados.map((c) => c.titulo));
  b.comunicados = b.comunicados.filter((c) => !comunicados.has(c.titulo));
  const avisos = new Set(ex.avisosTv.map((a) => a.texto));
  b.avisosTv = b.avisosTv.filter((a) => !avisos.has(a.texto));
  // O período de exemplo é o ano inteiro.
  b.rematriculas = b.rematriculas.filter(
    (r) => !r.inicio.endsWith('-01-01') || !r.fim.endsWith('-12-31'),
  );
  // As contas mudaram: todos entram de novo.
  Object.assign(b, { sessao: null, sessaoId: null, codigoPendente: null, sessoes: [] });
  b.notificacoes = [];
  b.backups = [];
  b.restauracoes = [];
  b.acessos = b.acessos.filter((a) => a.id > ex.acessos.length && !equipe.has(a.colaboradorId!));
  b.alertas = b.alertas.filter((a) => a.id > ex.alertas.length);
}

/** O acesso pronto de professor passa a mostrar as turmas de uma pessoa real da lista. */
function contas(b: Banco, saiu: Set<number>): void {
  const pessoa = b.equipe.find((c) => c.tipo === 'professores' && c.nome === PROFESSOR);
  b.usuarios = b.usuarios.filter((u) => {
    if (!saiu.has(u.colaboradorId)) return true;
    const livre = pessoa && !b.usuarios.some((x) => x.colaboradorId === pessoa.id);
    if (u.email !== CONTA_PROFESSOR || !livre) return false;
    Object.assign(u, { colaboradorId: pessoa.id, nome: pessoa.nome, movimentos: [] });
    return true;
  });
}

/**
 * Acesso de teste do Coordenador/Professor. Tem nome de função e começa sem turmas:
 * quem testa coloca uma no nome dele. Inclui uma vez só.
 */
export function contaCoordenadorProfessor(b: Banco): void {
  const nome = 'Coordenador/Professor CCA';
  const conta = 'coordenador.professor';
  if (b.usuarios.some((u) => u.email === `${conta}@demo.example`)) return;
  const pessoa = novoProfessor(b.equipe, nome, 'Inglês', [
    { tipo: 'CADASTRO', dados: {}, em: new Date().toISOString(), por: 'Sistema' },
  ]);
  pessoa.idiomas.push('Espanhol');
  b.equipe.push(pessoa);
  b.usuarios.push(usuario(pessoa.id, nome, conta, 'COORDENACAO_PROFESSOR'));
}

/** Acesso de teste do Administrador, também com nome de função. Inclui uma vez só. */
export function contaAdministrador(b: Banco): void {
  const nome = 'Administrador CCA';
  const conta = 'administrador';
  if (b.usuarios.some((u) => u.email === `${conta}@demo.example`)) return;
  const pessoa = novoProfessor(b.equipe, nome, '', [
    { tipo: 'CADASTRO', dados: {}, em: new Date().toISOString(), por: 'Sistema' },
  ]);
  const n = b.equipe.filter((c) => c.tipo === 'funcionarios').length + 1;
  Object.assign(pessoa, {
    tipo: 'funcionarios',
    codigo: `FUN${String(n).padStart(3, '0')}`,
    idiomas: [],
    cargo: 'OUTRO',
    setor: 'Administração do sistema',
  });
  b.equipe.push(pessoa);
  b.usuarios.push({ ...usuario(pessoa.id, nome, conta, 'ADMINISTRADOR'), usuario: conta });
}

/** Troca só o texto que é exatamente o nome, onde quer que esteja guardado. */
function trocarNomes(b: Banco): Banco {
  return JSON.parse(JSON.stringify(b), (_, v: unknown) =>
    typeof v === 'string' && v in NOMES ? NOMES[v] : v,
  ) as Banco;
}
