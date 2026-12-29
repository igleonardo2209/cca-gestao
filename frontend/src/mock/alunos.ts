import { fotoDe } from './fotos';
import {
  Aluno,
  DadosAluno,
  IdiomaEnviado,
  LinhaImportacao,
  PARENTESCOS,
  Responsavel,
  ResponsavelComAlunos,
  ResultadoImportacao,
  SituacaoAluno,
  VinculoResponsavel,
} from '../app/features/alunos/modelos';
import { cpfValido, dataValida, hojeIso, idade, soDigitos } from '../app/shared/formatos';
import { ENDERECO_VAZIO } from '../app/shared/modelos-pessoa';
import { AlunoGravado, Banco, permissoesDe, UsuarioSimulado } from './dados';
import { emailValido, exigirValido, Falha, semAcento } from './falha';
import { imagemDe } from './lgpd';
import { frequenciaDoAluno } from './frequencia';
import { notasDoAluno } from './notas';
import { alunosVisiveis, sairDasTurmas, turmasDoAluno } from './turmas';

const telefoneValido = (v: string) => !v || [10, 11].includes(v.length);

function normalizar(d: DadosAluno): DadosAluno {
  return {
    ...d,
    nome: d.nome.trim().replace(/\s+/g, ' '),
    cpf: soDigitos(d.cpf),
    telefone: soDigitos(d.telefone),
    email: d.email.trim(),
    endereco: { ...d.endereco, cep: soDigitos(d.endereco.cep) },
    responsaveis: d.responsaveis.map((r) => ({
      ...r,
      nome: r.nome.trim(),
      telefone: soDigitos(r.telefone),
      email: r.email.trim(),
    })),
  };
}

/** Problemas dos dados do aluno, como chaves usadas também no relatório da importação. */
function problemas(d: DadosAluno): string[] {
  const p: string[] = [];
  const principal = d.responsaveis.find((r) => r.principal);
  const nascimentoOk = dataValida(d.nascimento) && d.nascimento <= hojeIso();
  if (!d.nome) p.push('erro_nome');
  if (!nascimentoOk) p.push('erro_nascimento');
  if (!dataValida(d.entrada)) p.push('erro_entrada');
  if (d.cpf && !cpfValido(d.cpf)) p.push('erro_cpf');
  if (![d, ...d.responsaveis].every((x) => telefoneValido(x.telefone))) p.push('erro_telefone');
  if (![d, ...d.responsaveis].every((x) => emailValido(x.email))) p.push('erro_email');
  if (d.endereco.cep && d.endereco.cep.length !== 8) p.push('erro_cep');
  if (!d.responsaveis.every((r) => r.nome && PARENTESCOS.includes(r.parentesco)))
    p.push('erro_responsavel');
  if (nascimentoOk && idade(d.nascimento) < 18 && !(principal?.nome && principal.telefone))
    p.push('erro_menor');
  return p;
}

const mesmaPessoa = (a: { nome: string; nascimento: string; cpf: string }, b: typeof a) =>
  a.cpf && b.cpf
    ? a.cpf === b.cpf
    : semAcento(a.nome) === semAcento(b.nome) && a.nascimento === b.nascimento;

function expandir(b: Banco, a: AlunoGravado, restrito = false): Aluno {
  return {
    ...a,
    ...(restrito && { cpf: '', endereco: ENDERECO_VAZIO, observacao: '' }),
    foto: fotoDe(b, 'alunos', a.id),
    imagem: imagemDe(b, a),
    restrito,
    turmas: turmasDoAluno(b, a.id),
    frequencia: frequenciaDoAluno(b, a.id),
    notas: notasDoAluno(b, a.id),
    responsaveis: a.responsaveis.map((v): VinculoResponsavel => {
      const { nome, telefone, email } = b.responsaveis.find((r) => r.id === v.responsavelId)!;
      return { ...v, nome, telefone, email };
    }),
  };
}

function ligarResponsaveis(b: Banco, vinculos: VinculoResponsavel[]): AlunoGravado['responsaveis'] {
  return vinculos.map(
    ({ responsavelId, nome, telefone, email, parentesco, principal, recebeComunicados }) => {
      let id = responsavelId;
      if (id === null) {
        id = Math.max(0, ...b.responsaveis.map((r) => r.id)) + 1;
        b.responsaveis.push({ id, nome, telefone, email, endereco: ENDERECO_VAZIO });
      }
      return { responsavelId: id, parentesco, principal, recebeComunicados };
    },
  );
}

function criar(b: Banco, d: DadosAluno, por: string, tipo = 'CADASTRO'): AlunoGravado {
  const numero = b.proximoAluno++;
  const aluno: AlunoGravado = {
    ...d,
    id: numero,
    codigo: `CCA${String(numero).padStart(4, '0')}`,
    situacao: 'ATIVO',
    exigeNivelamento: false,
    percursos: [],
    nivelamentos: [],
    movimentos: [{ tipo, dados: {}, em: new Date().toISOString(), por }],
    responsaveis: ligarResponsaveis(b, d.responsaveis),
  };
  b.alunos.push(aluno);
  return aluno;
}

function gravar(
  b: Banco,
  enviado: DadosAluno,
  atual: AlunoGravado | null,
  por: string,
): AlunoGravado {
  const d = normalizar(enviado);
  const ids = d.responsaveis.map((r) => r.responsavelId).filter((x) => x !== null);
  if (b.responsaveis.some((r) => r.anonimizado && ids.includes(r.id)))
    throw new Falha(409, 'anonimizado');
  exigirValido(
    new Set(ids).size === ids.length && ids.every((id) => b.responsaveis.some((r) => r.id === id)),
  );
  // Contato de cadastro existente vem do próprio cadastro, não do que o formulário mandou.
  d.responsaveis = d.responsaveis.map((r) => {
    const { nome, telefone, email } = b.responsaveis.find((x) => x.id === r.responsavelId) ?? r;
    return { ...r, nome, telefone, email };
  });
  const p = problemas(d);
  if (p.length === 1 && p[0] === 'erro_menor') throw new Falha(409, 'responsavel_obrigatorio');
  exigirValido(
    !p.length && (!d.responsaveis.length || d.responsaveis.filter((r) => r.principal).length === 1),
  );
  const igual = b.alunos.find((a) => a !== atual && mesmaPessoa(a, d));
  if (igual) throw new Falha(409, 'aluno_repetido', { codigo: igual.codigo, nome: igual.nome });
  if (!atual) return criar(b, d, por);
  Object.assign(atual, d, { responsaveis: ligarResponsaveis(b, d.responsaveis) });
  mover(atual, por, 'ALTERACAO');
  return atual;
}

const mover = (a: AlunoGravado, por: string, tipo: string, dados: Record<string, string> = {}) =>
  a.movimentos.push({ tipo, dados, em: new Date().toISOString(), por });

function mudarSituacao(b: Banco, a: AlunoGravado, nova: SituacaoAluno, por: string): void {
  exigirValido(['ATIVO', 'INATIVO', 'DESISTENTE'].includes(nova));
  if (nova === a.situacao) return;
  if (nova === 'ATIVO') a.exigeNivelamento = true;
  else
    a.percursos
      .filter((p) => p.situacao === 'EM_CURSO')
      .forEach((p) => (p.situacao = 'INTERROMPIDO'));
  a.situacao = nova;
  if (nova !== 'ATIVO') sairDasTurmas(b, a, null, 'INTERRUPCAO', por);
  mover(a, por, { ATIVO: 'RETORNO', INATIVO: 'INATIVACAO', DESISTENTE: 'DESISTENCIA' }[nova]);
}

function definirIdioma(b: Banco, a: AlunoGravado, e: IdiomaEnviado, por: string): void {
  const livro = b.livros.find((l) => l.id === e.livroId);
  const idioma = b.idiomas.find((i) => i.nome === e.idioma);
  exigirValido(idioma && livro?.idioma === e.idioma && livro.disponivel);
  if (a.situacao !== 'ATIVO') throw new Falha(409, 'aluno_inativo');
  const percurso = a.percursos.find((p) => p.idioma === e.idioma);
  const turma = turmasDoAluno(b, a.id).find((t) => !t.fim && t.idioma === e.idioma);
  if (turma && percurso?.livroId !== livro.id)
    throw new Falha(409, 'aluno_em_turma', { turma: turma.nome });
  if (!e.teste) {
    if (a.exigeNivelamento || percurso?.situacao === 'INTERROMPIDO')
      throw new Falha(409, 'nivelamento_obrigatorio');
    if (percurso?.situacao === 'EM_CURSO') throw new Falha(409, 'idioma_em_curso');
  } else {
    const t = e.teste;
    exigirValido(
      idioma.niveis.includes(t.nivel) &&
        dataValida(t.data) &&
        t.data <= hojeIso() &&
        t.resultado.trim() &&
        t.aplicadoPor.trim(),
    );
    a.nivelamentos.push({ ...t, idioma: e.idioma });
    a.exigeNivelamento = false;
    mover(a, por, 'NIVELAMENTO', { idioma: e.idioma, nivel: t.nivel });
  }
  if (percurso) Object.assign(percurso, { livroId: livro.id, situacao: 'EM_CURSO' });
  else a.percursos.push({ idioma: e.idioma, livroId: livro.id, situacao: 'EM_CURSO' });
  mover(a, por, 'IDIOMA', { idioma: e.idioma, livro: livro.nome });
}

/** Confere tudo sem gravar nada. Duplicado é quem já existe no sistema ou apareceu antes na planilha. */
export function conferirImportacao(
  b: Banco,
  linhas: { numero: number; dados: DadosAluno }[],
): LinhaImportacao[] {
  const vistos: DadosAluno[] = [];
  return linhas.map(({ numero, dados }) => {
    const d = normalizar(dados);
    const existente = b.alunos.find((a) => mesmaPessoa(a, d))?.codigo;
    const repetido = vistos.some((v) => mesmaPessoa(v, d));
    vistos.push(d);
    return {
      numero,
      dados: d,
      erros: problemas(d),
      duplicado: existente ?? (repetido ? 'planilha' : null),
    };
  });
}

function importar(
  b: Banco,
  linhas: { numero: number; dados: DadosAluno }[],
  por: string,
): ResultadoImportacao {
  const conferidas = conferirImportacao(b, linhas);
  const boas = conferidas.filter((l) => !l.erros.length && !l.duplicado);
  const importados = boas.map(({ dados }) => {
    // Irmãos na mesma planilha, ou responsável já cadastrado: usa um cadastro só.
    dados.responsaveis.forEach((r) => {
      r.responsavelId =
        b.responsaveis.find(
          (x) => semAcento(x.nome) === semAcento(r.nome) && x.telefone === r.telefone,
        )?.id ?? null;
    });
    const { codigo, nome } = criar(b, dados, por, 'IMPORTACAO');
    return { codigo, nome };
  });
  return { importados, ignorados: conferidas.length - boas.length };
}

const comAlunos = (b: Banco, r: Responsavel): ResponsavelComAlunos => ({
  ...r,
  alunos: b.alunos.flatMap((a) =>
    a.responsaveis
      .filter((v) => v.responsavelId === r.id)
      .map((v) => ({ id: a.id, codigo: a.codigo, nome: a.nome, parentesco: v.parentesco })),
  ),
});

export function rotasAlunos(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  if (!/^\/api\/(alunos|responsaveis)(\/|$)/.test(url)) return undefined;
  exigir('alunos:ver');
  const visiveis = alunosVisiveis(b, u);
  const restrito = permissoesDe(b, u)['alunos:ver'] !== 'TODOS';
  if (url === '/api/alunos' && metodo === 'GET')
    return visiveis.map((a) => expandir(b, a, restrito));

  const rotaAluno = /^\/api\/alunos\/(\d+)(\/\w+)?(\/\w+)?$/.exec(url);
  const aluno = rotaAluno && visiveis.find((a) => a.id === Number(rotaAluno[1]));
  if (rotaAluno && !aluno) throw new Falha(404, 'nao_encontrado');
  if (metodo === 'GET' && aluno && !rotaAluno[2]) return expandir(b, aluno, restrito);

  if (url.startsWith('/api/responsaveis') && metodo === 'GET') {
    if (restrito) throw new Falha(403, 'sem_permissao');
    if (url === '/api/responsaveis') return b.responsaveis.map((r) => comAlunos(b, r));
  }
  const rotaResponsavel = /^\/api\/responsaveis\/(\d+)$/.exec(url);
  if (rotaResponsavel) {
    const r = b.responsaveis.find((x) => x.id === Number(rotaResponsavel[1]));
    if (!r) throw new Falha(404, 'nao_encontrado');
    if (metodo === 'GET') return comAlunos(b, r);
    exigir('alunos:editar');
    if (metodo === 'PUT') {
      if (r.anonimizado) throw new Falha(409, 'anonimizado');
      const e = corpo as Responsavel;
      const novo = {
        ...e,
        id: r.id,
        nome: e.nome.trim(),
        telefone: soDigitos(e.telefone),
        email: e.email.trim(),
        endereco: { ...e.endereco, cep: soDigitos(e.endereco.cep) },
      };
      exigirValido(novo.nome && telefoneValido(novo.telefone) && emailValido(novo.email));
      const principalDeMenor = b.alunos.some(
        (a) =>
          idade(a.nascimento) < 18 &&
          a.responsaveis.some((v) => v.principal && v.responsavelId === r.id),
      );
      if (principalDeMenor && !novo.telefone) throw new Falha(409, 'responsavel_obrigatorio');
      Object.assign(r, novo);
      return comAlunos(b, r);
    }
  }

  exigir('alunos:editar');
  switch (`${metodo} ${url}`) {
    case 'POST /api/alunos':
      return expandir(b, gravar(b, corpo as DadosAluno, null, u.nome));
    case 'POST /api/alunos/importacao':
      return conferirImportacao(b, corpo as LinhaImportacao[]);
    case 'POST /api/alunos/importacao/confirmar':
      return importar(b, corpo as LinhaImportacao[], u.nome);
  }
  if (!aluno) return undefined;
  if (aluno.anonimizado) throw new Falha(409, 'anonimizado');
  switch (`${metodo} ${rotaAluno[2] ?? ''}${rotaAluno[3] ?? ''}`) {
    case 'PUT ':
      gravar(b, corpo as DadosAluno, aluno, u.nome);
      break;
    case 'POST /situacao':
      mudarSituacao(b, aluno, (corpo as { situacao: SituacaoAluno }).situacao, u.nome);
      break;
    case 'POST /idiomas':
      definirIdioma(b, aluno, corpo as IdiomaEnviado, u.nome);
      break;
    case 'POST /idiomas/interromper': {
      const p = aluno.percursos.find(
        (x) => x.idioma === (corpo as { idioma: string }).idioma && x.situacao === 'EM_CURSO',
      );
      if (!p) throw new Falha(404, 'nao_encontrado');
      p.situacao = 'INTERROMPIDO';
      sairDasTurmas(b, aluno, p.idioma, 'INTERRUPCAO', u.nome);
      mover(aluno, u.nome, 'IDIOMA_INTERROMPIDO', { idioma: p.idioma });
      break;
    }
    default:
      return undefined;
  }
  return expandir(b, aluno);
}
