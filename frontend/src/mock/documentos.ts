import {
  AlunoParaDocumento,
  Certificado,
  Conteudo,
  Correcao,
  Documento,
  DocumentoResumo,
  LivroCursado,
  nomeDoNivel,
  OpcoesDocumento,
  PedidoDocumento,
  TIPOS_DOCUMENTO,
} from '../app/features/documentos/modelos';
import { dataValida, hojeIso } from '../app/shared/formatos';
import type { ResultadoGravado } from './ano-letivo';
import { papelDe } from './configuracoes';
import type { AlunoGravado, Banco, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { frequenciaNoPeriodo } from './frequencia';
import { horasDoCurso } from './matriculas';
import { boletinsDoAluno } from './notas';
import { anotar } from './turmas';

/**
 * Guarda o que o documento dizia no dia, não o PDF: a segunda via sai igual à primeira.
 * A logo fica de fora porque é grande; a segunda via usa a atual.
 */
export type DocumentoGravado = Omit<Documento, 'id' | 'numero' | 'valido'> & {
  id: number;
  numero: string;
  /** Qual resultado o certificado atesta. */
  resultado: string | null;
};

const chaveDoResultado = (r: ResultadoGravado) => `${r.turmaId}-${r.ciclo}-${r.livro}`;
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const resultadosDe = (b: Banco, alunoId: number) =>
  b.resultados
    .filter((r) => r.alunoId === alunoId)
    .sort((x, y) => x.em.localeCompare(y.em) || x.livro.localeCompare(y.livro));
const concluidosDe = (b: Banco, alunoId: number) =>
  resultadosDe(b, alunoId).filter((r) => r.resultado === 'APROVADO');

function turmasAtuais(b: Banco, a: AlunoGravado) {
  if (a.situacao !== 'ATIVO') return [];
  return b.turmas.flatMap((t) => {
    const v = t.vinculos.find((x) => x.alunoId === a.id && !x.fim);
    if (!v || t.situacao !== 'ATIVA') return [];
    const { nome, nivel } = b.livros.find((l) => l.id === t.livroId)!;
    return [
      {
        idioma: t.idioma,
        livro: nome,
        nivel,
        turma: t.nome,
        // O documento é sempre em português, qualquer que seja o idioma da tela.
        horarios: t.horarios.map((h) => `${DIAS[h.dia]} ${h.inicio} às ${h.fim}`).join(', '),
        desde: v.inicio,
      },
    ];
  });
}
const emCursoDe = (b: Banco, a: AlunoGravado): LivroCursado[] =>
  a.percursos
    .filter((p) => p.situacao === 'EM_CURSO')
    .map((p) => {
      const { nome, nivel } = b.livros.find((l) => l.id === p.livroId)!;
      return { idioma: p.idioma, livro: nome, nivel };
    });

function corrigir(c: Certificado, e: Correcao): Certificado {
  const { horas, em } = e;
  const [aluno, livro, nivel, nivelNome] = [e.aluno, e.livro, e.nivel, e.nivelNome].map((x) =>
    x.trim(),
  );
  exigirValido(
    aluno &&
      aluno.length <= 120 &&
      livro &&
      livro.length <= 80 &&
      nivel.length <= 10 &&
      nivelNome.length <= 40 &&
      Number.isInteger(horas) &&
      horas >= 1 &&
      horas <= 2000 &&
      dataValida(em) &&
      em <= hojeIso(),
  );
  return { ...c, aluno, livro, nivel: nivel || null, nivelNome: nivelNome || null, horas, em };
}

function montarConteudo(
  b: Banco,
  a: AlunoGravado,
  p: PedidoDocumento,
  u: UsuarioSimulado,
): Conteudo {
  switch (p.tipo) {
    case 'MATRICULA': {
      const turmas = turmasAtuais(b, a);
      if (!turmas.length) throw new Falha(409, 'documento_sem_turma');
      return { tipo: p.tipo, turmas };
    }
    case 'FREQUENCIA': {
      const { de = '', ate = '' } = p;
      exigirValido(dataValida(de) && dataValida(ate) && de <= ate && ate <= hojeIso());
      const idiomas = [...new Set(b.turmas.map((t) => t.idioma))]
        .map((idioma) => ({ idioma, ...frequenciaNoPeriodo(b, a.id, idioma, de, ate) }))
        .filter((f) => f.presencas + f.faltas + f.justificadas)
        .map(({ alerta: _, ...f }) => f);
      if (!idiomas.length) throw new Falha(409, 'documento_sem_aulas');
      return { tipo: p.tipo, de, ate, idiomas };
    }
    case 'CONCLUSAO': {
      const r = concluidosDe(b, a.id).find((x) => chaveDoResultado(x) === p.livro);
      if (!r) throw new Falha(409, 'documento_sem_conclusao');
      const { idioma, livro, nivel, em } = r;
      const c: Certificado = {
        ...{ tipo: p.tipo, aluno: a.nome, idioma, livro, nivel },
        nivelNome: nomeDoNivel(nivel, idioma),
        ...{ horas: horasDoCurso(b, a.id, r), em: hojeIso(new Date(em)) },
      };
      return p.certificado ? corrigir(c, p.certificado) : c;
    }
    case 'HISTORICO': {
      const boletins = boletinsDoAluno(b, a.id, u);
      const comBoletim = new Set(boletins.map((x) => parseInt(x.turmaId)));
      const livros = resultadosDe(b, a.id).map((r) => ({
        ano: r.ano,
        idioma: r.idioma,
        livro: r.livro,
        nivel: r.nivel,
        media: r.media,
        percentual: r.presencas + r.faltas ? (r.presencas / (r.presencas + r.faltas)) * 100 : null,
        resultado: r.resultado,
        semBoletim: !comBoletim.has(r.turmaId),
      }));
      const emCurso = emCursoDe(b, a);
      if (!livros.length && !emCurso.length && !boletins.length)
        throw new Falha(409, 'documento_sem_historico');
      return { tipo: p.tipo, livros, emCurso, boletins };
    }
  }
}

function montar(b: Banco, p: PedidoDocumento, u: UsuarioSimulado): Documento {
  exigirValido(TIPOS_DOCUMENTO.includes(p.tipo));
  const a = b.alunos.find((x) => x.id === p.alunoId);
  if (!a) throw new Falha(404, 'nao_encontrado');
  const { responsavel, cargoResponsavel, endereco } = b.configuracao.instituicao;
  return {
    id: null,
    numero: null,
    data: hojeIso(),
    cidade: endereco.cidade,
    escola: papelDe(b, 'certificados'),
    assinatura: { nome: responsavel, cargo: cargoResponsavel },
    aluno: { id: a.id, codigo: a.codigo, nome: a.nome, nascimento: a.nascimento, cpf: a.cpf },
    conteudo: montarConteudo(b, a, p, u),
    por: u.nome,
    valido: true,
  };
}

const vale = (b: Banco, d: DocumentoGravado) =>
  !d.resultado || concluidosDe(b, d.aluno.id).some((r) => chaveDoResultado(r) === d.resultado);
const comLogo = (c: Conteudo, logo: string | null): Conteudo =>
  c.tipo === 'HISTORICO'
    ? { ...c, boletins: c.boletins.map((x) => ({ ...x, escola: { ...x.escola, logo } })) }
    : c;
const abrir = (b: Banco, { resultado: _, ...d }: DocumentoGravado, valido: boolean): Documento => {
  const { logo } = b.configuracao.instituicao;
  return {
    ...d,
    escola: { ...d.escola, logo },
    conteudo: comLogo(d.conteudo, logo),
    valido,
  };
};

function emitir(b: Banco, p: PedidoDocumento, u: UsuarioSimulado): Documento {
  const d = montar(b, p, u);
  if (d.conteudo.tipo === 'CONCLUSAO' && !d.conteudo.horas)
    throw new Falha(409, 'documento_sem_horas');
  // A numeração recomeça a cada ano e nunca se repete.
  const ano = d.data.slice(0, 4);
  const ordem = b.documentos.filter((x) => x.data.startsWith(ano)).length + 1;
  const gravado: DocumentoGravado = {
    ...d,
    id: b.documentos.length + 1,
    numero: `${String(ordem).padStart(4, '0')}/${ano}`,
    escola: { ...d.escola, logo: null },
    conteudo: comLogo(d.conteudo, null),
    resultado: p.tipo === 'CONCLUSAO' ? p.livro! : null,
  };
  b.documentos.push(gravado);
  anotar(
    b.alunos.find((a) => a.id === p.alunoId)!,
    u.nome,
    `DOCUMENTO_${p.tipo}`,
    {
      numero: gravado.numero,
    },
  );
  return abrir(b, gravado, true);
}

const paraEscolha = (a: AlunoGravado): AlunoParaDocumento => ({
  id: a.id,
  codigo: a.codigo,
  nome: a.nome,
  ativo: a.situacao === 'ATIVO',
});
function opcoes(b: Banco, a: AlunoGravado, u: UsuarioSimulado): OpcoesDocumento {
  const concluidos = concluidosDe(b, a.id);
  return {
    aluno: paraEscolha(a),
    matricula: turmasAtuais(b, a).length > 0,
    historico:
      resultadosDe(b, a.id).length + emCursoDe(b, a).length + boletinsDoAluno(b, a.id, u).length >
      0,
    concluidos: concluidos.map((r) => ({
      chave: chaveDoResultado(r),
      idioma: r.idioma,
      livro: r.livro,
      nivel: r.nivel,
      em: hojeIso(new Date(r.em)),
    })),
  };
}
const resumir = (b: Banco, d: DocumentoGravado): DocumentoResumo => ({
  id: d.id,
  numero: d.numero,
  tipo: d.conteudo.tipo,
  aluno: d.aluno.nome,
  codigo: d.aluno.codigo,
  // O livro cursado, mesmo que o certificado tenha saído com o nome corrigido.
  livro: d.resultado?.split('-').slice(2).join('-') ?? null,
  data: d.data,
  por: d.por,
  valido: vale(b, d),
});

/** Devolve `undefined` quando a chamada não é deste módulo. */
export function rotasDocumentos(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const rota = /^\/api\/documentos(?:\/(previa|alunos|opcoes|\d+))?(?:\/(\d+))?$/.exec(url);
  if (!rota) return undefined;
  exigir('documentos:ver');
  if ((corpo as PedidoDocumento | null)?.certificado) exigir('documentos:corrigir');
  const [, parte, id] = rota;
  switch (`${metodo} ${parte && /^\d/.test(parte) ? ':id' : (parte ?? '')}`) {
    case 'GET ':
      return b.documentos.map((d) => resumir(b, d)).reverse();
    case 'GET alunos':
      return b.alunos.map(paraEscolha).sort((x, y) => x.nome.localeCompare(y.nome));
    case 'GET opcoes': {
      const a = b.alunos.find((x) => x.id === Number(id));
      if (!a) throw new Falha(404, 'nao_encontrado');
      return opcoes(b, a, u);
    }
    case 'GET :id': {
      const d = b.documentos.find((x) => x.id === Number(parte));
      if (!d) throw new Falha(404, 'nao_encontrado');
      return abrir(b, d, vale(b, d));
    }
    case 'POST previa':
      return montar(b, corpo as PedidoDocumento, u);
    case 'POST ':
      return emitir(b, corpo as PedidoDocumento, u);
  }
  return undefined;
}
