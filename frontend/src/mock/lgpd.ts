import {
  AutorizacaoImagem,
  NovaAutorizacao,
  NovoPedido,
  PainelLgpd,
  PALAVRA,
  PedidoLgpd,
  PRAZO_DIAS,
  SecaoExportada,
  TIPOS_PEDIDO,
  Titular,
  TipoTitular,
} from '../app/features/seguranca/privacidade';
import { CRITERIOS_THEMATIC } from '../app/features/thematic/modelos';
import { dataValida, hojeIso, idade } from '../app/shared/formatos';
import { ENDERECO_VAZIO, enderecoTexto } from '../app/shared/modelos-pessoa';
import { proximoId } from './acessos';
import { gravarAuditoria } from './auditoria';
import { confirmarForte } from './backups';
import type { AlunoGravado, Banco, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import type { ContratoGravado } from './matriculas';
import { alunosVisiveis, turmasDoAluno } from './turmas';

export interface ConsentimentoGravado {
  id: number;
  alunoId: number;
  responsavelId: number | null;
  data: string;
  registradoPor: string;
  revogadaEm: string | null;
}
export type PedidoGravado = Omit<PedidoLgpd, 'titular'> & { titular: NovoPedido['titular'] };

export const ANONIMO = 'Anonimizado';
const DIA = 86_400_000;

// ───────────── Autorização de uso de imagem ─────────────

export function imagemDe(b: Banco, a: AlunoGravado): AutorizacaoImagem | null {
  const c = b.consentimentos.filter((x) => x.alunoId === a.id).at(-1);
  if (!c) return null;
  return {
    por: b.responsaveis.find((r) => r.id === c.responsavelId)?.nome ?? a.nome,
    data: c.data,
    registradoPor: c.registradoPor,
    revogadaEm: c.revogadaEm,
  };
}

/** Quem retirou a autorização não pode voltar a ter foto sem uma nova. */
export function conferirImagem(b: Banco, alunoId: number): void {
  const ultima = b.consentimentos.filter((x) => x.alunoId === alunoId).at(-1);
  if (ultima?.revogadaEm) throw new Falha(409, 'imagem_revogada');
}

function rotasImagem(
  b: Banco,
  metodo: string,
  id: number,
  corpo: unknown,
  u: UsuarioSimulado,
): unknown {
  const a = alunosVisiveis(b, u).find((x) => x.id === id);
  if (!a) throw new Falha(404, 'nao_encontrado');
  if (a.anonimizado) throw new Falha(409, 'anonimizado');
  const em = new Date().toISOString();
  const valida = b.consentimentos.find((x) => x.alunoId === id && !x.revogadaEm);
  if (metodo === 'POST') {
    const e = corpo as NovaAutorizacao;
    if (valida) throw new Falha(409, 'imagem_autorizada');
    exigirValido(dataValida(e.data) && e.data <= hojeIso());
    if (e.responsavelId === null) {
      if (idade(a.nascimento) < 18) throw new Falha(409, 'imagem_menor');
    } else exigirValido(a.responsaveis.some((r) => r.responsavelId === e.responsavelId));
    b.consentimentos.push({
      id: proximoId(b.consentimentos),
      alunoId: id,
      responsavelId: e.responsavelId,
      data: e.data,
      registradoPor: u.nome,
      revogadaEm: null,
    });
    a.movimentos.push({ tipo: 'IMAGEM_AUTORIZADA', dados: {}, em, por: u.nome });
    return { imagem: imagemDe(b, a) };
  }
  if (metodo === 'DELETE') {
    if (!valida) throw new Falha(404, 'nao_encontrado');
    valida.revogadaEm = em;
    b.fotos = b.fotos.filter((f) => !(f.dono === 'alunos' && f.id === id));
    a.movimentos.push({ tipo: 'IMAGEM_REVOGADA', dados: {}, em, por: u.nome });
    return { imagem: imagemDe(b, a) };
  }
  return undefined;
}

// ───────────── Pedidos dos titulares ─────────────

const alunosDo = (b: Banco, responsavelId: number) =>
  b.alunos.filter((a) => a.responsaveis.some((v) => v.responsavelId === responsavelId));

function titular(b: Banco, tipo: TipoTitular, id: number): Titular {
  const p = b[tipo].find((x) => x.id === id);
  if (!p) throw new Falha(404, 'nao_encontrado');
  const anonimizado = 'anonimizado' in p && !!p.anonimizado;
  return {
    tipo,
    id,
    nome: p.nome,
    codigo: 'codigo' in p ? p.codigo : '',
    anonimizado,
    // Dados da equipe têm guarda obrigatória por lei trabalhista: não se apagam por aqui.
    anonimizavel:
      !anonimizado &&
      (tipo === 'alunos'
        ? (p as AlunoGravado).situacao !== 'ATIVO'
        : tipo === 'responsaveis' && alunosDo(b, id).every((a) => a.situacao !== 'ATIVO')),
  };
}
const completo = (b: Banco, p: PedidoGravado): PedidoLgpd => ({
  ...p,
  titular: titular(b, p.titular.tipo, p.titular.id),
});

const desdeQuando = (a: AlunoGravado) =>
  a.movimentos
    .map((m) => m.em)
    .sort()
    .at(-1)
    ?.slice(0, 10) ?? a.entrada;

function painel(b: Banco): PainelLgpd {
  const anos = b.configuracao.seguranca.retencaoAnos;
  const corte = new Date();
  corte.setFullYear(corte.getFullYear() - anos);
  const limite = hojeIso(corte);
  const resumo = ({ id, codigo, nome }: AlunoGravado) => ({ id, codigo, nome });
  return {
    pedidos: b.pedidosLgpd.map((p) => completo(b, p)).reverse(),
    retencaoAnos: anos,
    vencidos: b.alunos
      .filter((a) => a.situacao !== 'ATIVO' && !a.anonimizado && desdeQuando(a) < limite)
      .map((a) => ({ ...resumo(a), desde: desdeQuando(a) })),
    semAutorizacao: b.alunos
      .filter(
        (a) =>
          b.fotos.some((f) => f.dono === 'alunos' && f.id === a.id) &&
          !b.consentimentos.some((c) => c.alunoId === a.id && !c.revogadaEm),
      )
      .map(resumo),
  };
}

/** Tudo o que o sistema guarda sobre a pessoa, em tabelas. */
function exportar(b: Banco, tipo: TipoTitular, id: number): SecaoExportada[] {
  titular(b, tipo, id);
  const secoes: SecaoExportada[] = [];
  const incluir = (nome: string, colunas: string[], linhas: SecaoExportada['linhas']) => {
    if (linhas.length) secoes.push({ id: nome, colunas, linhas });
  };
  if (tipo === 'responsaveis') {
    const r = b.responsaveis.find((x) => x.id === id)!;
    incluir(
      'cadastro',
      ['nome', 'telefone', 'email', 'endereco'],
      [[r.nome, r.telefone, r.email, enderecoTexto(r.endereco)]],
    );
    incluir(
      'alunos',
      ['codigo', 'nome'],
      alunosDo(b, id).map((a) => [a.codigo, a.nome]),
    );
    incluir(
      'contratos',
      ['data', 'numero', 'cpf', 'rg', 'situacao'],
      b.contratos
        .filter((c) => c.pessoa.responsavelId === id)
        .map((c) => [
          c.data,
          c.numero,
          c.pessoa.responsavelCpf,
          c.pessoa.responsavelRg,
          c.situacao,
        ]),
    );
    return secoes;
  }
  if (tipo === 'equipe') {
    const c = b.equipe.find((x) => x.id === id)!;
    incluir(
      'cadastro',
      'nome cpf nascimento telefone email endereco admissao desligamento formacao'.split(' '),
      [
        [
          c.nome,
          c.cpf,
          c.nascimento,
          c.telefone,
          c.email,
          enderecoTexto(c.endereco),
          c.admissao,
          c.desligamento,
          c.formacao,
        ],
      ],
    );
    incluir(
      'ausencias',
      ['tipo', 'inicio', 'fim'],
      c.ausencias.map((x) => [x.tipo, x.inicio, x.fim]),
    );
    const conta = b.usuarios.find((x) => x.colaboradorId === id);
    if (conta)
      incluir(
        'acesso',
        ['email', 'usuario', 'cargo', 'ativo'],
        [[conta.email, conta.usuario, conta.cargo, conta.ativo]],
      );
    incluir(
      'solicitacoes',
      ['data', 'conteudo'],
      b.solicitacoes
        .filter((s) => s.autorId === id)
        .map((s) => [
          s.em.slice(0, 10),
          [s.assunto, s.prova, s.paginas, s.detalhe].filter(Boolean).join(' · '),
        ]),
    );
    return secoes;
  }
  const a = b.alunos.find((x) => x.id === id)!;
  incluir(
    'cadastro',
    'codigo nome cpf nascimento genero telefone email endereco entrada situacao observacao'.split(
      ' ',
    ),
    [
      [
        a.codigo,
        a.nome,
        a.cpf,
        a.nascimento,
        a.genero,
        a.telefone,
        a.email,
        enderecoTexto(a.endereco),
        a.entrada,
        a.situacao,
        a.observacao,
      ],
    ],
  );
  incluir(
    'responsaveis',
    ['nome', 'telefone', 'email'],
    a.responsaveis.map((v) => {
      const r = b.responsaveis.find((x) => x.id === v.responsavelId)!;
      return [r.nome, r.telefone, r.email];
    }),
  );
  incluir(
    'turmas',
    ['turmaId', 'livro', 'inicio', 'fim'],
    turmasDoAluno(b, id).map((t) => [t.nome, t.livro, t.inicio, t.fim]),
  );
  incluir(
    'nivelamentos',
    ['data', 'idioma', 'nivel', 'resultado', 'observacao'],
    a.nivelamentos.map((n) => [n.data, n.idioma, n.nivel, n.resultado, n.observacao]),
  );
  incluir(
    'notas',
    ['data', 'prova', 'avaliacaoId', 'nota'],
    b.notas
      .filter((n) => n.alunoId === id)
      .flatMap((n) => {
        const v = b.avaliacoes.find((x) => x.id === n.avaliacaoId)!;
        return n.tentativas.map((x) => [x.data, v.prova, v.nome, x.valor]);
      }),
  );
  incluir(
    'presencas',
    ['data', 'turmaId', 'situacao', 'justificativa'],
    b.aulas.flatMap((x) =>
      x.presencas
        .filter((p) => p.alunoId === id)
        .map((p) => [
          x.data,
          b.turmas.find((t) => t.id === x.turmaId)!.nome,
          p.situacao,
          p.justificativa,
        ]),
    ),
  );
  incluir(
    'reposicoes',
    ['dataFalta', 'data', 'turmaId', 'situacao', 'feito'],
    b.reposicoes
      .filter((r) => r.alunoId === id)
      .map((r) => [
        r.dataFalta,
        r.data,
        b.turmas.find((t) => t.id === r.turmaId)!.nome,
        r.situacao,
        r.feito,
      ]),
  );
  incluir(
    'observacoes',
    ['data', 'texto'],
    b.observacoes.filter((o) => o.alunoId === id).map((o) => [o.em.slice(0, 10), o.texto]),
  );
  incluir(
    'tarefas',
    ['data', 'turmaId', 'situacao'],
    b.aulas.flatMap((x) =>
      x.entregas
        .filter((e) => e.alunoId === id)
        .map((e) => [x.data, b.turmas.find((t) => t.id === x.turmaId)!.nome, e.situacao]),
    ),
  );
  incluir(
    'anotacoes',
    ['data', 'texto'],
    b.anotacoes.filter((o) => o.alunoId === id).map((o) => [o.em.slice(0, 10), o.texto]),
  );
  incluir(
    'resultados',
    ['ano', 'livro', 'media', 'resultado'],
    b.resultados.filter((r) => r.alunoId === id).map((r) => [r.ano, r.livro, r.media, r.resultado]),
  );
  incluir(
    'documentos',
    ['data', 'tipo', 'numero'],
    b.documentos.filter((d) => d.aluno.id === id).map((d) => [d.data, d.conteudo.tipo, d.numero]),
  );
  incluir(
    'contratos',
    ['data', 'numero', 'tipo', 'ano', 'livro', 'situacao', 'rg', 'endereco', 'telefone'],
    b.contratos
      .filter((c) => c.alunoId === id)
      .map((c) => [
        c.data,
        c.numero,
        c.tipo,
        c.ano,
        c.livro,
        c.situacao,
        c.pessoa.rg,
        c.pessoa.endereco,
        c.pessoa.celular,
      ]),
  );
  incluir(
    'pedidos_livros',
    ['livro', 'chegada', 'entrega', 'valor', 'pagador', 'forma', 'pedidoEm'],
    b.pedidosLivros
      .filter((p) => p.alunoId === id)
      .map((p) => [
        b.livros.find((l) => l.id === p.livroId)!.nome,
        p.chegada,
        p.entrega,
        p.pagamento ? p.pagamento.valor / 100 : '',
        p.pagamento?.pagador ?? '',
        p.pagamento?.forma ?? '',
        p.pagamento?.data ?? '',
      ]),
  );
  incluir(
    'champions',
    ['data', 'criterio', 'pontos'],
    b.championsPontos
      .filter((p) => p.alunoIds.includes(id))
      .map((p) => [
        p.semana,
        b.championsCriterios.find((c) => c.id === p.criterioId)?.nome ?? '',
        p.pontos,
      ]),
  );
  incluir(
    'clube',
    ['data', 'conteudo', 'resultado'],
    b.encontros
      .filter((e) => e.presentes.some((p) => p.alunoId === id))
      .map((e) => [e.data, e.tema, e.vencedores.includes(id) ? 'VENCEU' : 'PRESENTE']),
  );
  incluir(
    'thematic',
    ['data', 'conteudo', ...CRITERIOS_THEMATIC],
    b.thematics.flatMap((x) =>
      x.notas.filter((n) => n.alunoId === id).map((n) => [x.data, x.tema, ...n.valores]),
    ),
  );
  incluir(
    'imagem',
    ['data', 'revogadaEm'],
    b.consentimentos.filter((c) => c.alunoId === id).map((c) => [c.data, c.revogadaEm]),
  );
  return secoes;
}

/** Fica só que houve um contrato: número, datas e valores. A cópia assinada é apagada. */
function limparContratos(b: Banco, quais: (c: ContratoGravado) => boolean): void {
  for (const c of b.contratos.filter(quais)) {
    b.arquivos = b.arquivos.filter((a) => !c.anexoIds.includes(a.id));
    c.anexoIds = [];
    c.motivo = c.texto = c.quadro = '';
    c.pessoa = {
      ...c.pessoa,
      nome: ANONIMO,
      genero: '',
      cpf: '',
      rg: '',
      orgao: '',
      estadoCivil: 'OUTRO',
      profissao: '',
      endereco: '',
      bairro: '',
      cep: '',
      cidade: '',
      residencial: '',
      celular: '',
      referencia1: '',
      referencia2: '',
      nascimento: `${c.pessoa.nascimento.slice(0, 4)}-01-01`,
      responsavel: c.pessoa.responsavel && ANONIMO,
      responsavelCpf: '',
      responsavelRg: '',
    };
  }
}

/**
 * Tira tudo o que identifica a pessoa e mantém notas, presenças e resultados sem dono,
 * para os números da escola continuarem certos. Não tem volta.
 */
function anonimizar(b: Banco, tipo: 'alunos' | 'responsaveis', id: number): void {
  const nomes = new Set<string>();
  const limpar = (parte: 'alunos' | 'responsaveis', quem: number) => {
    // O histórico guarda que houve mudança, sem os valores.
    for (const r of b.auditoria)
      if (r.pessoa?.tipo === parte && r.pessoa.id === quem)
        r.campos = r.campos.map((c) => ({ campo: c.campo, de: null, para: null, oculto: true }));
  };
  const responsavel = (rid: number) => {
    const r = b.responsaveis.find((x) => x.id === rid)!;
    nomes.add(r.nome);
    Object.assign(r, {
      nome: ANONIMO,
      telefone: '',
      email: '',
      endereco: ENDERECO_VAZIO,
      anonimizado: true,
    });
    limparContratos(b, (c) => c.pessoa.responsavelId === rid);
    limpar('responsaveis', rid);
  };
  if (tipo === 'responsaveis') responsavel(id);
  else {
    const a = b.alunos.find((x) => x.id === id)!;
    nomes.add(a.nome);
    Object.assign(a, {
      nome: ANONIMO,
      cpf: '',
      genero: '',
      telefone: '',
      email: '',
      observacao: '',
      endereco: ENDERECO_VAZIO,
      // Só o ano, para os números por idade.
      nascimento: `${a.nascimento.slice(0, 4)}-01-01`,
      nivelamentos: a.nivelamentos.map((n) => ({ ...n, observacao: '' })),
      movimentos: a.movimentos.map((m) => ({ ...m, dados: {} })).filter((m) => m.tipo !== 'FOTO'),
      anonimizado: true,
    });
    // Quem só era responsável por ele também não precisa mais ficar.
    const sos = a.responsaveis
      .map((v) => v.responsavelId)
      .filter((r) => alunosDo(b, r).every((x) => x.anonimizado));
    a.responsaveis = [];
    sos.forEach(responsavel);
    b.fotos = b.fotos.filter((f) => !(f.dono === 'alunos' && f.id === id));
    b.consentimentos = b.consentimentos.filter((c) => c.alunoId !== id);
    b.observacoes = b.observacoes.filter((o) => o.alunoId !== id);
    b.anotacoes = b.anotacoes.filter((o) => o.alunoId !== id);
    b.pedidosLivros = b.pedidosLivros.filter((p) => p.alunoId !== id);
    limparContratos(b, (c) => c.alunoId === id);
    for (const p of b.aulas.flatMap((x) => x.presencas)) if (p.alunoId === id) p.justificativa = '';
    // As feitas ficam, sem o texto, porque contam na frequência da turma.
    b.reposicoes = b.reposicoes.filter((r) => r.alunoId !== id || r.situacao === 'FEITA');
    for (const r of b.reposicoes) if (r.alunoId === id) r.feito = '';
    for (const m of b.correcoes.flatMap((x) => x.mudancas))
      if (m.alunoId === id) m.justificativa = '';
    for (const d of b.documentos)
      if (d.aluno.id === id) {
        d.aluno = { ...d.aluno, nome: ANONIMO, cpf: '', nascimento: a.nascimento };
        if (d.conteudo.tipo === 'CONCLUSAO') d.conteudo.aluno = ANONIMO;
        if (d.conteudo.tipo === 'HISTORICO')
          for (const x of d.conteudo.boletins) {
            x.aluno.nome = ANONIMO;
            x.observacoes = [];
          }
      }
    limpar('alunos', id);
  }
  for (const p of b.pedidosLivros)
    if (p.pagamento && nomes.has(p.pagamento.pagador)) p.pagamento.pagador = ANONIMO;
  // O nome também fica na linha do tempo das turmas e da equipe.
  for (const m of [...b.turmas, ...b.equipe, ...b.alunos].flatMap((x) => x.movimentos))
    for (const [k, v] of Object.entries(m.dados)) if (nomes.has(v)) m.dados[k] = ANONIMO;
  b.notificacoes = b.notificacoes.filter(
    (n) => !Object.values(n.dados).some((v) => nomes.has(String(v))),
  );
  for (const p of b.pedidosLgpd)
    if (p.titular.tipo === tipo && p.titular.id === id) p.solicitante = p.detalhe = '';
}

export function rotasLgpd(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const imagem = /^\/api\/alunos\/(\d+)\/imagem$/.exec(url);
  if (imagem) {
    exigir('alunos:editar');
    return rotasImagem(b, metodo, Number(imagem[1]), corpo, u);
  }
  if (!/^\/api\/lgpd(\/|$)/.test(url)) return undefined;
  exigir('seguranca:ver');
  const alvo = corpo as { tipo: TipoTitular; id: number };
  switch (`${metodo} ${url.slice('/api/lgpd'.length)}`) {
    case 'GET ':
      return painel(b);
    case 'GET /titulares':
      return (['alunos', 'responsaveis', 'equipe'] as const).flatMap((tipo) =>
        b[tipo].map((x) => titular(b, tipo, x.id)).filter((x) => !x.anonimizado),
      );
    case 'POST /pedidos': {
      const e = corpo as NovoPedido;
      exigirValido(
        TIPOS_PEDIDO.includes(e.tipo) &&
          ['alunos', 'responsaveis', 'equipe'].includes(e.titular?.tipo) &&
          e.solicitante.length <= 120 &&
          e.detalhe.length <= 1000,
      );
      if (titular(b, e.titular.tipo, e.titular.id).anonimizado) throw new Falha(409, 'anonimizado');
      const p: PedidoGravado = {
        id: proximoId(b.pedidosLgpd),
        tipo: e.tipo,
        titular: { tipo: e.titular.tipo, id: e.titular.id },
        solicitante: e.solicitante.trim(),
        detalhe: e.detalhe.trim(),
        em: new Date().toISOString(),
        prazo: hojeIso(new Date(Date.now() + PRAZO_DIAS * DIA)),
        situacao: 'ABERTO',
        resposta: '',
        por: u.nome,
        concluidoEm: null,
      };
      b.pedidosLgpd.push(p);
      return completo(b, p);
    }
    case 'POST /exportacao': {
      exigirValido(['alunos', 'responsaveis', 'equipe'].includes(alvo.tipo));
      const secoes = exportar(b, alvo.tipo, alvo.id);
      gravarAuditoria(b, u, {
        acao: 'EXPORTOU',
        modulo: 'seguranca',
        pessoa: { tipo: alvo.tipo, id: alvo.id },
        texto: '',
        rota: null,
        campos: [],
      });
      return secoes;
    }
    case 'POST /anonimizacao': {
      const { tipo, id } = alvo;
      exigirValido(tipo === 'alunos' || tipo === 'responsaveis');
      const t = titular(b, tipo, id);
      if (t.anonimizado) throw new Falha(409, 'anonimizado');
      if (!t.anonimizavel) throw new Falha(409, 'titular_ativo');
      confirmarForte(u, corpo as { senha: string; palavra: string }, PALAVRA.anonimizar);
      anonimizar(b, tipo, id);
      return titular(b, tipo, id);
    }
  }
  const rota = /^\/api\/lgpd\/pedidos\/(\d+)$/.exec(url);
  const p = rota && b.pedidosLgpd.find((x) => x.id === Number(rota[1]));
  if (!p) throw new Falha(404, 'nao_encontrado');
  if (metodo === 'GET') return completo(b, p);
  if (metodo === 'PUT') {
    const e = corpo as { situacao: 'ATENDIDO' | 'NEGADO'; resposta: string };
    if (p.situacao !== 'ABERTO') throw new Falha(409, 'pedido_concluido');
    exigirValido(
      ['ATENDIDO', 'NEGADO'].includes(e.situacao) &&
        e.resposta?.trim() &&
        e.resposta.length <= 1000,
    );
    Object.assign(p, {
      situacao: e.situacao,
      resposta: e.resposta.trim(),
      concluidoEm: new Date().toISOString(),
    });
    return completo(b, p);
  }
  return undefined;
}
