import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { delay, dematerialize, materialize, of, throwError } from 'rxjs';
import { Sessao } from '../app/core/modelos';
import { Avaliacao, lacunas, Livro, LivroEnviado } from '../app/features/materiais/modelos';
import {
  Banco,
  bancoInicial,
  IDIOMAS_ENSINO,
  MARCADOR,
  PERMISSOES,
  UsuarioSimulado,
  VERSAO_BANCO,
} from './dados';

const CHAVE = MARCADOR;
const MAX_TENTATIVAS = 5;

class Falha {
  constructor(
    readonly status: number,
    readonly codigo: string,
    readonly dados?: Record<string, unknown>,
  ) {}
}

export function lerBanco(): Banco {
  try {
    const b = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Banco | null;
    if (b?.versao === VERSAO_BANCO) return b;
  } catch {
    // Conteúdo ilegível: recomeça com os dados de exemplo.
  }
  return bancoInicial();
}

const paraSessao = (u: UsuarioSimulado): Sessao => ({
  nome: u.nome,
  email: u.email,
  cargo: u.cargo,
  permissoes: PERMISSOES[u.cargo],
  preferencias: u.preferencias,
});

function validarLivro(b: Banco, l: LivroEnviado, id: number | null): void {
  const { criterios, mediaMinima, unidades, unidadesPorProva } = l.avaliacao;
  const idioma = IDIOMAS_ENSINO.find((i) => i.nome === l.idioma);
  const nomes = criterios.map((c) => c.nome.trim().toLowerCase());
  const proximo = b.livros.find((x) => x.id === l.proximoId);
  const valido =
    l.nome.trim() &&
    l.colecao.trim() &&
    idioma &&
    (l.nivel === null || idioma.niveis.includes(l.nivel)) &&
    (l.proximoId === null || proximo?.idioma === l.idioma) &&
    mediaMinima > 0 &&
    mediaMinima <= 100 &&
    new Set(nomes).size === nomes.length &&
    (unidades === null || lacunas(unidades, unidadesPorProva ?? 1).length > 0) &&
    (unidadesPorProva === null ||
      lacunas(unidades ?? unidadesPorProva, unidadesPorProva).length > 0) &&
    criterios.every(
      (c) =>
        c.nome.trim() &&
        c.pontos > 0 &&
        c.pontos <= 100 &&
        (c.minimo === null || (c.minimo > 0 && c.minimo <= c.pontos)),
    );
  if (!valido) throw new Falha(400, 'dados_invalidos');

  const igual = (x: string) => x.trim().toLowerCase() === l.nome.trim().toLowerCase();
  if (b.livros.some((x) => x.id !== id && x.idioma === l.idioma && igual(x.nome)))
    throw new Falha(409, 'nome_repetido');
  for (
    let p = proximo, passos = 0;
    p && passos <= b.livros.length;
    p = b.livros.find((x) => x.id === p!.proximoId), passos++
  )
    if (p.id === id) throw new Falha(409, 'sequencia_circular');
  // Outros livros apontam para este: mudar o idioma quebraria a sequência deles.
  if (
    b.livros.some((x) => x.id !== id && x.proximoId === id && id !== null && x.idioma !== l.idioma)
  )
    throw new Falha(400, 'dados_invalidos');

  if (!l.ativar) return;
  if (!lacunas(unidades, unidadesPorProva).length) throw new Falha(409, 'sem_unidades');
  const total = criterios.reduce((s, c) => s + Math.round(c.pontos * 100), 0) / 100;
  if (total !== 100) throw new Falha(409, 'total_diferente_100', { total });
}

function gravarLivro(b: Banco, enviado: LivroEnviado, atual: Livro | null): Livro {
  validarLivro(b, enviado, atual?.id ?? null);
  const { avaliacao, ativar, ...dados } = enviado;
  const nova: Avaliacao = {
    ...avaliacao,
    versao: (atual?.ativo?.versao ?? 0) + 1,
    criterios: avaliacao.criterios.map((c) => ({ ...c, nome: c.nome.trim() })),
  };
  const { ativo = null } = atual ?? {};
  const mudou = !ativo || JSON.stringify(resumo(nova)) !== JSON.stringify(resumo(ativo));
  const livro: Livro = {
    ...dados,
    nome: dados.nome.trim(),
    colecao: dados.colecao.trim(),
    id: atual?.id ?? Math.max(0, ...b.livros.map((l) => l.id)) + 1,
    ativo: ativar && mudou ? nova : ativo,
    rascunho: ativar || !mudou ? null : nova,
  };
  if (atual) b.livros[b.livros.indexOf(atual)] = livro;
  else b.livros.push(livro);
  return livro;
}
const resumo = (a: Avaliacao) => [
  a.unidades,
  a.unidadesPorProva,
  a.mediaMinima,
  a.criterios.map((c) => [c.nome, c.pontos, c.minimo]),
];

/** Regras do servidor, simuladas. Somem na Fase 7, quando a API de verdade entrar. */
export function responder(b: Banco, metodo: string, url: string, corpo: unknown): unknown {
  const chamada = `${metodo} ${url}`;

  if (chamada === 'GET /api/demo/contas')
    return b.usuarios.map(({ email, senha, cargo }) => ({ email, senha, cargo }));
  if (chamada === 'POST /api/demo/restaurar') return void Object.assign(b, bancoInicial());

  if (chamada === 'POST /api/sessao') {
    const { email, senha } = corpo as { email: string; senha: string };
    const u = b.usuarios.find((x) => x.email === email.trim().toLowerCase());
    if (!u) throw new Falha(401, 'credenciais');
    if (u.bloqueado) throw new Falha(401, 'conta_bloqueada');
    if (u.senha !== senha) {
      u.tentativas += 1;
      u.bloqueado = u.tentativas >= MAX_TENTATIVAS;
      throw new Falha(401, u.bloqueado ? 'conta_bloqueada' : 'credenciais');
    }
    u.tentativas = 0;
    b.sessao = u.email;
    return paraSessao(u);
  }

  const u = b.usuarios.find((x) => x.email === b.sessao);
  if (!u) throw new Falha(401, 'sessao_expirada');
  const exigir = (p: string) => {
    if (!(p in PERMISSOES[u.cargo])) throw new Falha(403, 'sem_permissao');
  };

  switch (chamada) {
    case 'GET /api/sessao':
      return paraSessao(u);
    case 'DELETE /api/sessao':
      b.sessao = null;
      return null;
    case 'PUT /api/conta/preferencias':
      u.preferencias = corpo as UsuarioSimulado['preferencias'];
      return null;
    case 'PUT /api/conta/senha': {
      const { atual, nova } = corpo as { atual: string; nova: string };
      if (atual !== u.senha) throw new Falha(400, 'senha_atual_incorreta');
      if (nova === u.senha) throw new Falha(400, 'senha_repetida');
      if (nova.length < 12) throw new Falha(400, 'dados_invalidos');
      u.senha = nova;
      return null;
    }
    case 'GET /api/idiomas':
      return IDIOMAS_ENSINO;
    case 'GET /api/livros':
      exigir('materiais:ver');
      return b.livros;
    case 'POST /api/livros':
      exigir('materiais:editar');
      return gravarLivro(b, corpo as LivroEnviado, null);
  }

  const rota = /^\/api\/livros\/(\d+)(\/rascunho)?$/.exec(url);
  if (rota) {
    exigir('materiais:ver');
    const livro = b.livros.find((x) => x.id === Number(rota[1]));
    if (!livro) throw new Falha(404, 'nao_encontrado');
    if (metodo === 'GET' && !rota[2]) return livro;
    exigir('materiais:editar');
    if (metodo === 'PUT' && !rota[2]) return gravarLivro(b, corpo as LivroEnviado, livro);
    if (metodo === 'DELETE' && rota[2]) {
      livro.rascunho = null;
      return livro;
    }
  }
  throw new Falha(404, 'nao_encontrado');
}

export const apiSimulada: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);
  const banco = lerBanco();
  let resultado;
  try {
    const body = responder(banco, req.method, req.url, structuredClone(req.body)) ?? null;
    resultado = of(new HttpResponse({ status: 200, body: structuredClone(body) }));
  } catch (e) {
    const { status, codigo, dados } = e instanceof Falha ? e : new Falha(500, 'servidor');
    resultado = throwError(
      () => new HttpErrorResponse({ status, url: req.url, error: { status, codigo, dados } }),
    );
  }
  localStorage.setItem(CHAVE, JSON.stringify(banco));
  return resultado.pipe(materialize(), delay(250), dematerialize());
};
