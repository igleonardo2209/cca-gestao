import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { delay, dematerialize, materialize, of, throwError } from 'rxjs';
import { Sessao } from '../app/core/modelos';
import { CriteriosEnviados, Material } from '../app/features/materiais/modelos';
import { Banco, bancoInicial, MARCADOR, PERMISSOES, UsuarioSimulado, VERSAO_BANCO } from './dados';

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

export function validarCriterios(c: CriteriosEnviados): void {
  const nomes = c.criterios.map((x) => x.nome.trim().toLowerCase());
  const valido =
    c.mediaMinima > 0 &&
    c.mediaMinima <= 100 &&
    new Set(nomes).size === nomes.length &&
    c.criterios.every(
      (x) =>
        x.nome.trim() &&
        x.pontos > 0 &&
        x.pontos <= 100 &&
        (x.minimo === null || (x.minimo > 0 && x.minimo <= x.pontos)),
    );
  if (!valido) throw new Falha(400, 'dados_invalidos');
  const total = c.criterios.reduce((s, x) => s + Math.round(x.pontos * 100), 0) / 100;
  if (c.ativar && total !== 100) throw new Falha(409, 'total_diferente_100', { total });
}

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
    case 'GET /api/materiais':
      exigir('materiais:ver');
      return b.materiais;
  }

  const rota = /^\/api\/materiais\/(\d+)(\/criterios(?:\/rascunho)?)?$/.exec(url);
  if (rota) {
    exigir('materiais:ver');
    const m = b.materiais.find((x) => x.id === Number(rota[1]));
    if (!m) throw new Falha(404, 'nao_encontrado');
    if (metodo === 'GET' && !rota[2]) return m;
    if (metodo === 'PUT' && rota[2] === '/criterios') {
      exigir('criterios:editar');
      return gravarCriterios(m, corpo as CriteriosEnviados);
    }
    if (metodo === 'DELETE' && rota[2] === '/criterios/rascunho') {
      exigir('criterios:editar');
      m.rascunho = null;
      return m;
    }
  }
  throw new Falha(404, 'nao_encontrado');
}

function gravarCriterios(m: Material, c: CriteriosEnviados): Material {
  validarCriterios(c);
  const esquema = {
    versao: (m.ativo?.versao ?? 0) + 1,
    mediaMinima: c.mediaMinima,
    criterios: c.criterios.map((x) => ({ ...x, nome: x.nome.trim() })),
  };
  if (c.ativar) Object.assign(m, { ativo: esquema, rascunho: null });
  else m.rascunho = esquema;
  return m;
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
