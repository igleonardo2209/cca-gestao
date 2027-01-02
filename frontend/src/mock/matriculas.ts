import { reais } from '../app/shared/dinheiro';
import { acessoTotal } from '../app/features/usuarios/modelos';
import {
  AlunoParaContrato,
  AlunoRenovacao,
  Assinatura,
  Condicoes,
  Contrato,
  ContratoAberto,
  ContratoResumo,
  ESTADOS_CIVIS,
  EXTENSOES_CONTRATO,
  LIMITES_CONDICOES,
  MAX_MOTIVO,
  ModeloContrato,
  OpcoesContrato,
  PainelMatriculas,
  PedidoContrato,
  PeriodoRematricula,
  PessoaDigitada,
} from '../app/features/matriculas/modelos';
import { preencher } from '../app/features/matriculas/texto-contrato';
import { MAX_ANEXOS } from '../app/shared/anexos.service';
import { cpfValido, dataValida, hojeIso, idade, soDigitos } from '../app/shared/formatos';
import { enderecoTexto } from '../app/shared/modelos-pessoa';
import { proximoId } from './acessos';
import { anexosDe, podeAnexar } from './arquivos';
import type { AlunoGravado, Banco, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { fotoDe } from './fotos';
import { anotar, turmasDoAluno } from './turmas';

export type ContratoGravado = Contrato & { id: number; numero: string; anexoIds: number[] };

const vale = (c: ContratoGravado) => c.situacao !== 'CANCELADO';
const anoAtual = () => Number(hojeIso().slice(0, 4));
const anosPossiveis = () => [anoAtual(), anoAtual() + 1];
const menor = (a: AlunoGravado) => idade(a.nascimento) < 18;

function alunoDe(b: Banco, id: number): AlunoGravado {
  const a = b.alunos.find((x) => x.id === id);
  if (!a) throw new Falha(404, 'nao_encontrado');
  return a;
}
const cursosDe = (b: Banco, a: AlunoGravado) =>
  a.situacao !== 'ATIVO'
    ? []
    : a.percursos
        .filter((p) => p.situacao === 'EM_CURSO')
        .map((p) => {
          const livro = b.livros.find((l) => l.id === p.livroId)!;
          const t = turmasDoAluno(b, a.id).find((x) => !x.fim && x.idioma === p.idioma);
          return {
            idioma: p.idioma,
            livro: livro.nome,
            colecao: livro.colecao,
            turma: t?.nome ?? '',
          };
        });
const igual = (x: string, y: string) => x.trim().toLowerCase() === y.trim().toLowerCase();
/** O modelo da coleção do livro. Coleção nova, sem modelo: vale o que a pessoa escolher. */
const modeloDe = (b: Banco, colecao: string): ModeloContrato | undefined =>
  b.configuracao.contrato.modelos.find((m) => m.colecoes.some((x) => igual(x, colecao)));
/** A carga horária que o certificado atesta: do contrato do aluno; sem ele, do modelo (D132). */
export function horasDoCurso(
  b: Banco,
  alunoId: number,
  r: { idioma: string; livro: string; ano: number },
): number | null {
  const l = b.contratos
    .filter((c) => c.alunoId === alunoId && c.idioma === r.idioma && vale(c))
    .reverse();
  const c = l.find((x) => x.livro === r.livro) ?? l.find((x) => x.ano === r.ano);
  const livro = b.livros.find((x) => x.idioma === r.idioma && x.nome === r.livro);
  const modelo = livro && modeloDe(b, livro.colecao);
  return (c ?? modelo)?.condicoes.cargaHoraria ?? null;
}
const contratoDoAno = (b: Banco, alunoId: number, idioma: string, ano: number) =>
  b.contratos.find((c) => c.alunoId === alunoId && c.idioma === idioma && c.ano === ano && vale(c));

const resumo = (c: ContratoGravado): ContratoResumo => ({
  id: c.id,
  numero: c.numero,
  alunoId: c.alunoId,
  aluno: c.pessoa.nome,
  codigo: c.pessoa.codigo,
  tipo: c.tipo,
  ano: c.ano,
  idioma: c.idioma,
  livro: c.livro,
  data: c.data,
  situacao: c.situacao,
  assinadoEm: c.assinadoEm,
  comCopia: c.anexoIds.length > 0,
});
const abrir = (b: Banco, { anexoIds, ...c }: ContratoGravado): ContratoAberto => ({
  ...c,
  logo: b.configuracao.instituicao.logo,
  anexos: anexosDe(b, anexoIds),
});

// ───────────── Rematrícula ─────────────

const abertoHoje = (p: PeriodoRematricula) => p.inicio <= hojeIso() && hojeIso() <= p.fim;

/** Quem estuda hoje e já estava na escola antes do ano novo precisa renovar, idioma por idioma. */
function renovacoes(b: Banco, ano: number): AlunoRenovacao[] {
  return b.alunos
    .flatMap((a) =>
      cursosDe(b, a).map((x): AlunoRenovacao | null => {
        const c = contratoDoAno(b, a.id, x.idioma, ano);
        // Matrícula nova para o próprio ano não é renovação.
        if (c?.tipo === 'MATRICULA') return null;
        return {
          alunoId: a.id,
          aluno: a.nome,
          codigo: a.codigo,
          foto: fotoDe(b, 'alunos', a.id),
          idioma: x.idioma,
          livro: x.livro,
          turma: x.turma,
          contratoId: c?.id ?? null,
          situacao: c ? (c.situacao as 'EMITIDO' | 'ASSINADO') : 'FALTA',
        };
      }),
    )
    .filter((x) => x !== null)
    .sort((x, y) => x.aluno.localeCompare(y.aluno));
}
function painel(b: Banco): PainelMatriculas {
  // O aberto hoje; senão, o do ano mais novo.
  const periodos = [...b.rematriculas].sort((x, y) => y.ano - x.ano);
  const p = periodos.find(abertoHoje) ?? periodos[0];
  return {
    contratos: b.contratos.map(resumo).reverse(),
    periodo: p ? { ...p, aberto: abertoHoje(p), alunos: renovacoes(b, p.ano) } : null,
  };
}
function gravarPeriodo(b: Banco, e: PeriodoRematricula): void {
  exigirValido(
    anosPossiveis().includes(e.ano) &&
      dataValida(e.inicio) &&
      dataValida(e.fim) &&
      e.inicio <= e.fim,
  );
  const novo = { ano: e.ano, inicio: e.inicio, fim: e.fim };
  const atual = b.rematriculas.find((p) => p.ano === e.ano);
  if (atual) Object.assign(atual, novo);
  else b.rematriculas.push(novo);
}

// ───────────── Preencher ─────────────

function opcoes(b: Banco, a: AlunoGravado): OpcoesContrato {
  const doAluno = b.contratos.filter((c) => c.alunoId === a.id && vale(c));
  const ultimo = doAluno.at(-1);
  const vinculos = [...a.responsaveis].sort((x, y) => Number(y.principal) - Number(x.principal));
  const responsaveis = vinculos.map((v) => b.responsaveis.find((r) => r.id === v.responsavelId)!);
  const r = responsaveis.at(0);
  const casa = a.endereco.logradouro || !r ? a.endereco : r.endereco;
  const rua = enderecoTexto({ ...casa, bairro: '', cidade: '', uf: '', cep: '' });
  const antes = ultimo?.pessoa;
  const mesmo = antes?.responsavelId === (r?.id ?? null);
  const aberta = b.rematriculas.find(abertoHoje)?.ano ?? null;
  return {
    aluno: {
      id: a.id,
      codigo: a.codigo,
      nome: a.nome,
      nascimento: a.nascimento,
      genero: a.genero,
      menor: menor(a),
    },
    responsaveis: responsaveis.map(({ id, nome, telefone }) => ({ id, nome, telefone })),
    cursos: cursosDe(b, a).map(({ idioma, livro, colecao }) => ({
      idioma,
      livro,
      modeloId: modeloDe(b, colecao)?.id ?? null,
    })),
    modelos: b.configuracao.contrato.modelos.map(({ id, nome, condicoes }) => ({
      id,
      nome,
      condicoes: { ...condicoes },
    })),
    pessoa: {
      cpf: a.cpf,
      rg: antes?.rg ?? '',
      orgao: antes?.orgao ?? '',
      estadoCivil: antes?.estadoCivil ?? 'SOLTEIRO',
      profissao: antes?.profissao ?? 'ESTUDANTE',
      endereco: rua,
      bairro: casa.bairro,
      cep: casa.cep,
      cidade: [casa.cidade, casa.uf].filter(Boolean).join(' - '),
      residencial: antes?.residencial ?? '',
      celular: a.telefone || r?.telefone || '',
      referencia1: r?.telefone ?? '',
      referencia2: responsaveis.at(1)?.telefone ?? '',
      responsavelId: r?.id ?? null,
      responsavelCpf: (mesmo && antes?.responsavelCpf) || '',
      responsavelRg: (mesmo && antes?.responsavelRg) || '',
    },
    renovacao: doAluno.length > 0,
    anos: anosPossiveis(),
    aberta,
  };
}

const TELEFONES = ['residencial', 'celular', 'referencia1', 'referencia2'] as const;
const TEXTOS = [
  'rg',
  'orgao',
  'profissao',
  'endereco',
  'bairro',
  'cidade',
  'responsavelRg',
] as const;

function conferirPessoa(a: AlunoGravado, e: PessoaDigitada): PessoaDigitada {
  const d: PessoaDigitada = {
    cpf: soDigitos(e.cpf),
    rg: e.rg.trim(),
    orgao: e.orgao.trim(),
    estadoCivil: e.estadoCivil,
    profissao: e.profissao.trim(),
    endereco: e.endereco.trim(),
    bairro: e.bairro.trim(),
    cep: soDigitos(e.cep),
    cidade: e.cidade.trim(),
    residencial: soDigitos(e.residencial),
    celular: soDigitos(e.celular),
    referencia1: soDigitos(e.referencia1),
    referencia2: soDigitos(e.referencia2),
    responsavelId: e.responsavelId,
    responsavelCpf: soDigitos(e.responsavelCpf),
    responsavelRg: e.responsavelRg.trim(),
  };
  exigirValido(
    ESTADOS_CIVIS.includes(d.estadoCivil) &&
      TELEFONES.every((c) => !d[c] || [10, 11].includes(d[c].length)) &&
      TEXTOS.every((c) => d[c].length <= 150) &&
      (!d.cep || d.cep.length === 8) &&
      (!d.cpf || cpfValido(d.cpf)) &&
      (!d.responsavelCpf || cpfValido(d.responsavelCpf)) &&
      (d.responsavelId === null || a.responsaveis.some((v) => v.responsavelId === d.responsavelId)),
  );
  // Quem assina precisa ter CPF: o responsável do menor de idade, ou o próprio aluno adulto.
  if (menor(a) && d.responsavelId === null) throw new Falha(409, 'responsavel_obrigatorio');
  exigirValido(menor(a) ? d.responsavelCpf : d.cpf);
  if (d.responsavelId === null) d.responsavelCpf = d.responsavelRg = '';
  return d;
}
export function conferirCondicoes(e: Condicoes): Condicoes {
  const c: Condicoes = {
    cargaHoraria: e.cargaHoraria,
    meses: e.meses,
    horasSemana: e.horasSemana,
    materialIncluso: e.materialIncluso,
    parcelas: e.parcelas,
    parcela: e.parcela,
    desconto: e.desconto,
    primeiroDia: e.primeiroDia,
    dia: e.dia,
    material: e.material,
  };
  exigirValido(
    Object.entries(LIMITES_CONDICOES).every(([k, [min, max]]) => {
      const n = c[k as keyof typeof LIMITES_CONDICOES];
      return Number.isInteger(n) && n >= min && n <= max;
    }) &&
      [c.parcela, c.desconto, c.material].every((n) => Number.isInteger(n) && n >= 0) &&
      c.parcela > 0 &&
      c.desconto < c.parcela &&
      typeof c.materialIncluso === 'boolean',
  );
  return c;
}

function montar(b: Banco, e: PedidoContrato, por: string): Contrato {
  const a = alunoDe(b, e.alunoId);
  if (a.situacao !== 'ATIVO') throw new Falha(409, 'aluno_inativo');
  const curso = cursosDe(b, a).find((x) => x.idioma === e.idioma);
  const campanha = e.campanha.trim();
  exigirValido(
    curso &&
      ['MATRICULA', 'REMATRICULA'].includes(e.tipo) &&
      anosPossiveis().includes(e.ano) &&
      campanha &&
      campanha.length <= 80,
  );
  const repetido = contratoDoAno(b, a.id, e.idioma, e.ano);
  if (repetido)
    throw new Falha(409, 'contrato_repetido', { numero: repetido.numero, ano: String(e.ano) });
  if (e.tipo === 'REMATRICULA' && !b.rematriculas.some((p) => p.ano === e.ano && abertoHoje(p)))
    throw new Falha(409, 'rematricula_fechada', { ano: String(e.ano) });
  const modelo =
    modeloDe(b, curso.colecao) ?? b.configuracao.contrato.modelos.find((m) => m.id === e.modeloId);
  exigirValido(modelo);
  const pessoa = conferirPessoa(a, e.pessoa);
  const i = b.configuracao.instituicao;
  const { empresa, quadro, texto } = b.configuracao.contrato;
  const { logradouro, numero, complemento, bairro, cidade, uf } = i.endereco;
  const base = {
    id: null,
    numero: null,
    alunoId: a.id,
    tipo: e.tipo,
    ano: e.ano,
    idioma: curso.idioma,
    livro: curso.livro,
    campanha,
    data: hojeIso(),
    empresa: {
      nome: empresa,
      razaoSocial: i.razaoSocial || i.nomeFantasia,
      cnpj: i.cnpj,
      endereco: [[logradouro, numero].filter(Boolean).join(', '), complemento]
        .filter(Boolean)
        .join(' '),
      bairro,
      cidade: [cidade, uf].filter(Boolean).join(' - '),
    },
    pessoa: {
      ...pessoa,
      codigo: a.codigo,
      nome: a.nome,
      genero: a.genero,
      nascimento: a.nascimento,
      responsavel: b.responsaveis.find((r) => r.id === pessoa.responsavelId)?.nome ?? '',
    },
    modelo: modelo.nome,
    // A mensalidade é a do modelo, não importa o que venha na chamada.
    condicoes: conferirCondicoes({ ...e.condicoes, parcela: modelo.condicoes.parcela }),
    situacao: 'EMITIDO' as const,
    assinadoEm: null,
    motivo: '',
    por,
  };
  return { ...base, quadro: preencher(quadro, base), texto: preencher(texto, base) };
}

export function emitirContrato(b: Banco, e: PedidoContrato, por: string): ContratoGravado {
  const c = montar(b, e, por);
  // A numeração recomeça a cada ano e nunca se repete, nem com cancelamento.
  const ano = c.data.slice(0, 4);
  const ordem = b.contratos.filter((x) => x.data.startsWith(ano)).length + 1;
  const gravado: ContratoGravado = {
    ...c,
    id: proximoId(b.contratos),
    numero: `${String(ordem).padStart(4, '0')}/${ano}`,
    anexoIds: [],
  };
  b.contratos.push(gravado);
  anotar(alunoDe(b, e.alunoId), por, `CONTRATO_${c.tipo}`, { numero: gravado.numero });
  return gravado;
}

// ───────────── Depois de emitido ─────────────

function assinar(b: Banco, c: ContratoGravado, e: Assinatura, u: UsuarioSimulado): void {
  if (!vale(c)) throw new Falha(409, 'contrato_cancelado');
  exigirValido(
    dataValida(e.data) &&
      e.data >= c.data &&
      e.data <= hojeIso() &&
      e.anexoIds.length <= MAX_ANEXOS &&
      new Set(e.anexoIds).size === e.anexoIds.length &&
      e.anexoIds.every((id) => podeAnexar(b, id, c.anexoIds, u)) &&
      anexosDe(b, e.anexoIds).every((x) =>
        EXTENSOES_CONTRATO.includes(x.nome.split('.').at(-1)!.toLowerCase()),
      ),
  );
  if (c.situacao !== 'ASSINADO')
    anotar(alunoDe(b, c.alunoId), u.nome, 'CONTRATO_ASSINADO', { numero: c.numero });
  Object.assign(c, { situacao: 'ASSINADO', assinadoEm: e.data, anexoIds: [...e.anexoIds] });
}
function cancelar(b: Banco, c: ContratoGravado, motivo: string, u: UsuarioSimulado): void {
  if (!vale(c)) throw new Falha(409, 'contrato_cancelado');
  const texto = motivo.trim();
  exigirValido(texto && texto.length <= MAX_MOTIVO);
  Object.assign(c, { situacao: 'CANCELADO', motivo: texto });
  anotar(alunoDe(b, c.alunoId), u.nome, 'CONTRATO_CANCELADO', { numero: c.numero });
}

/** Para a escola ver como fica, a demonstração começa com dois contratos e a rematrícula aberta. */
export function contratosDeExemplo(b: Banco): void {
  const hoje = hojeIso();
  const ano = anoAtual();
  b.rematriculas = [{ ano: ano + 1, inicio: `${ano}-01-01`, fim: `${ano}-12-31` }];
  b.contratos = [];
  [1, 7].forEach((id, i) => {
    const a = b.alunos.find((x) => x.id === id);
    if (a?.situacao !== 'ATIVO' || a.anonimizado) return;
    const o = opcoes(b, a);
    const curso = o.cursos.at(0);
    const modelo = o.modelos.find((m) => m.id === curso?.modeloId);
    if (!curso || !modelo) return;
    // CPF inventado, só com os dígitos certos.
    const cpf = '11144477735';
    const c = emitirContrato(
      b,
      {
        alunoId: id,
        idioma: curso.idioma,
        tipo: 'MATRICULA',
        ano,
        campanha: `CAMPANHA DE MATRÍCULAS ${ano}`,
        pessoa: {
          ...o.pessoa,
          cpf: o.pessoa.cpf || cpf,
          responsavelCpf: o.responsaveis.length ? cpf : '',
        },
        modeloId: null,
        condicoes: { ...modelo.condicoes, desconto: 3_090, material: 63_990 },
      },
      'Lívia Rocha',
    );
    if (i === 0) Object.assign(c, { situacao: 'ASSINADO', assinadoEm: hoje });
  });
}

/** Quem pode abrir a cópia assinada: os mesmos que veem os contratos. */
export const contratosVisiveis = (b: Banco, permissoes: object): { anexoIds: number[] }[] =>
  'matriculas:ver' in permissoes ? b.contratos : [];

/** Devolve `undefined` quando a chamada não é deste módulo. */
/** Acima do limite que a escola definiu, só quem tem acesso total emite. */
function dentroDoLimite(b: Banco, e: PedidoContrato, u: UsuarioSimulado): PedidoContrato {
  const limite = b.configuracao.contrato.descontoMaximo ?? null;
  if (limite !== null && e.condicoes.desconto > limite && !acessoTotal(u.cargo))
    throw new Falha(403, 'desconto_acima', { limite: reais(limite) });
  return e;
}

export function rotasMatriculas(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  if (!/^\/api\/matriculas(\/|$)/.test(url)) return undefined;
  exigir('matriculas:ver');
  const parte = url.slice('/api/matriculas'.length);
  if (metodo === 'GET') {
    if (!parte) return painel(b);
    if (parte === '/alunos') {
      exigir('matriculas:editar');
      return b.alunos
        .filter((a) => a.situacao === 'ATIVO')
        .map((a): AlunoParaContrato => {
          const idiomas = cursosDe(b, a).map((c) => c.idioma);
          return { id: a.id, codigo: a.codigo, nome: a.nome, idiomas: idiomas.join(', ') };
        });
    }
    const doAluno = /^\/(opcoes|aluno)\/(\d+)$/.exec(parte);
    if (doAluno) {
      const a = alunoDe(b, Number(doAluno[2]));
      if (doAluno[1] === 'aluno')
        return b.contratos
          .filter((c) => c.alunoId === a.id)
          .map(resumo)
          .reverse();
      exigir('matriculas:editar');
      return opcoes(b, a);
    }
  }
  if (`${metodo} ${parte}` === 'PUT /periodo') {
    exigir('matriculas:periodo');
    gravarPeriodo(b, corpo as PeriodoRematricula);
    return painel(b);
  }
  if (metodo !== 'GET') exigir('matriculas:editar');
  if (metodo === 'POST' && parte === '/previa')
    return {
      ...montar(b, dentroDoLimite(b, corpo as PedidoContrato, u), u.nome),
      logo: b.configuracao.instituicao.logo,
      anexos: [],
    } satisfies ContratoAberto;
  if (metodo === 'POST' && !parte)
    return abrir(b, emitirContrato(b, dentroDoLimite(b, corpo as PedidoContrato, u), u.nome));

  const rota = /^\/(\d+)(\/\w+)?$/.exec(parte);
  if (!rota) return undefined;
  const c = b.contratos.find((x) => x.id === Number(rota[1]));
  if (!c) throw new Falha(404, 'nao_encontrado');
  switch (`${metodo} ${rota[2] ?? ''}`) {
    case 'GET ':
      break;
    case 'PUT /assinatura':
      assinar(b, c, corpo as Assinatura, u);
      break;
    case 'POST /cancelamento':
      cancelar(b, c, (corpo as { motivo: string }).motivo, u);
      break;
    default:
      return undefined;
  }
  return abrir(b, c);
}
