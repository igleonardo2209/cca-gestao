import { identificacao } from '../app/features/usuarios/modelos';
import { rotasNotas } from './notas';
import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { catchError, delay, dematerialize, from, materialize, throwError } from 'rxjs';
import { Sessao } from '../app/core/modelos';
import {
  Banco,
  bancoDeExemplos,
  bancoDaEscola,
  bancoInicial,
  MARCADOR,
  permissoesDe,
  UsuarioSimulado,
  migrar,
  VERSAO_BANCO,
} from './dados';
import { rotasDocumentos } from './documentos';
import { rotasAnoLetivo } from './ano-letivo';
import { rotasAlunos } from './alunos';
import { rotasProximoLivro } from './proximo-livro';
import { rotasAndamento } from './andamento';
import { abrirArquivo, enviarArquivo, lerArquivo } from './arquivos';
import { avisar, comPermissao, liberado } from './avisar';
import { eventosVisiveis, rotasCalendario } from './calendario';
import { comunicadosVisiveis, rotasComunicados } from './comunicados';
import { rotasNotificacoes } from './notificacoes';
import { rotasEquipe } from './equipe';
import { Falha } from './falha';
import { fotoDe, rotasFotos } from './fotos';
import { rotasFrequencia } from './frequencia';
import { rotasReposicoes } from './reposicoes';
import { lerPlanilha, modeloPlanilha } from './planilha';
import { contratosVisiveis, rotasMatriculas } from './matriculas';
import { PdfEnviado, rotasLivros, ROTA_DO_PDF } from './livros';
import { CAMPO_PDF, PartePdf } from '../app/features/materiais/modelos';
import { apagarPdf, apagarPdfs, guardarPdf, lerPdf } from './pdf-dos-livros';
import { rotasPainel } from './painel';
import { rotasPlanejamento } from './planejamento';
import {
  anotarNegado,
  conferirSessoes,
  encerrarSessoes,
  entrar,
  entrarComCodigo,
  rotasConta,
  rotasSeguranca,
  sair,
  usuarioDaSessao,
} from './acessos';
import { auditar, auditarConsulta, fotografar } from './auditoria';
import { rotasAnotacoes } from './anotacoes';
import { rotasBusca } from './busca';
import { rotasFalhas } from './falhas';
import { rotasBackups } from './backups';
import { rotasLgpd } from './lgpd';
import { rotasChampions } from './champions';
import { rotasClube } from './clube';
import { rotasGerador } from './gerador';
import { contaAdministrador, contaCoordenadorProfessor, soDaEscola } from './sem-exemplos';
import { rotasSolicitacoes } from './solicitacoes';
import { rotasThematic } from './thematic';
import { comTurmasDeTeste, paginasDeTeste, thematicsDeTeste } from './turmas-de-teste';
import { rotasTv } from './tv';
import { rotasRelatorios } from './relatorios';
import { rotasTurmas } from './turmas';
import { rotasConfiguracoes } from './configuracoes';
import { definirSenha, rotasUsuarios, trocaPendente } from './usuarios';

const CHAVE = MARCADOR;
const CONTAS_DEMO = [
  ...[
    'direcao',
    'administrador',
    'coordenacao',
    'coordenador.professor',
    'secretaria',
    'professor',
  ].map((c) => `${c}@demo.example`),
  'ccapainelrecep',
];
/** O que a conta da TV alcança. Qualquer outra chamada é recusada, mesmo as que só pedem sessão. */
const DA_TV =
  /^(GET \/api\/(sessao|tv(\/fotos\/\w+\/\d+)?)|DELETE \/api\/sessao|POST \/api\/erros)$/;

/** Os testes de tela usam pessoas e turmas fictícias (`1`) ou só o cadastro da escola (`escola`). */
const inicio = () => localStorage.getItem('CCA_EXEMPLOS');
const novoBanco = () =>
  inicio() === '1' ? bancoDeExemplos() : inicio() === 'escola' ? bancoDaEscola() : bancoInicial();

export function lerBanco(): Banco {
  try {
    const b = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Banco | null;
    if (b?.versao === VERSAO_BANCO) return b;
    // A troca pelos dados da escola foi na versão 30 e só acontece uma vez.
    const comFicticios = b && b.versao < 30;
    const semTeste = b && b.versao < 33;
    const semPaginas = b && b.versao < 43;
    const migrado = b && migrar(b);
    if (!migrado) return novoBanco();
    if (inicio() === '1') return migrado;
    const daEscola = comFicticios ? soDaEscola(migrado, bancoDeExemplos()) : migrado;
    contaCoordenadorProfessor(daEscola);
    contaAdministrador(daEscola);
    // As turmas de teste chegaram na versão 33. Quem apagar as suas não as recebe de novo.
    if (inicio() === 'escola') return daEscola;
    const pronto = thematicsDeTeste(semTeste ? comTurmasDeTeste(daEscola) : daEscola);
    return semPaginas ? paginasDeTeste(pronto) : pronto;
  } catch {
    // Conteúdo ilegível: recomeça do início.
  }
  return novoBanco();
}

const paraSessao = (b: Banco, u: UsuarioSimulado): Sessao => ({
  colaboradorId: u.colaboradorId,
  foto: fotoDe(b, 'equipe', u.colaboradorId),
  nome: u.nome,
  email: u.email,
  usuario: u.usuario,
  cargo: u.cargo,
  permissoes: permissoesDe(b, u),
  preferencias: u.preferencias,
  trocarSenha: trocaPendente(b, u),
  parametros: {
    mediaPadrao: b.parametros.mediaPadrao,
    vagasPadrao: b.parametros.vagasPadrao,
    senhaMinimo: b.configuracao.seguranca.senhaMinimo,
  },
});

/** Regras do servidor, simuladas. Somem na Fase 7, quando a API de verdade entrar. */
export function responder(b: Banco, metodo: string, url: string, corpo: unknown): unknown {
  const chamada = `${metodo} ${url}`;

  if (chamada === 'GET /api/demo/contas')
    // Só as contas de exemplo: as que a direção criar ficam com a senha entregue à pessoa.
    return b.usuarios
      .filter((u) => CONTAS_DEMO.includes(identificacao(u)))
      .sort((x, y) => CONTAS_DEMO.indexOf(identificacao(x)) - CONTAS_DEMO.indexOf(identificacao(y)))
      .map((u) => ({ email: identificacao(u), senha: u.senha, cargo: u.cargo }));
  if (chamada === 'POST /api/demo/restaurar') return void Object.assign(b, novoBanco());

  if (chamada === 'POST /api/sessao') {
    const { email, senha } = corpo as { email: string; senha: string };
    const u = entrar(b, email, senha);
    return u ? paraSessao(b, u) : { etapa: 'CODIGO' };
  }
  if (chamada === 'POST /api/sessao/codigo')
    return paraSessao(b, entrarComCodigo(b, (corpo as { codigo: string }).codigo));

  const u = usuarioDaSessao(b);
  const antes = metodo === 'GET' ? null : fotografar(b);
  try {
    const resposta = atenderPessoa(b, metodo, url, corpo, u);
    if (antes) auditar(b, antes, u);
    auditarConsulta(b, chamada, u);
    return resposta;
  } catch (e) {
    if (e instanceof Falha && e.status === 403 && e.codigo === 'sem_permissao')
      anotarNegado(b, u, chamada);
    throw e;
  }
}

function atenderPessoa(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  u: UsuarioSimulado,
): unknown {
  const chamada = `${metodo} ${url}`;
  const exigir = (p: string) => {
    if (!(p in permissoesDe(b, u))) throw new Falha(403, 'sem_permissao');
  };

  if (u.cargo === 'PAINEL' && !DA_TV.test(chamada)) throw new Falha(403, 'sem_permissao');

  switch (chamada) {
    case 'GET /api/sessao':
      return paraSessao(b, u);
    case 'DELETE /api/sessao':
      sair(b, u);
      return null;
    case 'PUT /api/conta/preferencias':
      u.preferencias = corpo as UsuarioSimulado['preferencias'];
      return null;
    case 'PUT /api/conta/senha': {
      const { atual, nova } = corpo as { atual: string; nova: string };
      if (atual !== u.senha) throw new Falha(400, 'senha_atual_incorreta');
      if (nova === u.senha) throw new Falha(400, 'senha_repetida');
      const { senhaMinimo, senhasLembradas } = b.configuracao.seguranca;
      if (nova.length < senhaMinimo) throw new Falha(400, 'dados_invalidos');
      if (senhasLembradas && u.senhasAnteriores.slice(-senhasLembradas).includes(nova))
        throw new Falha(400, 'senha_usada');
      definirSenha(u, nova, false);
      encerrarSessoes(b, u, b.sessaoId);
      return null;
    }
  }

  if (trocaPendente(b, u)) throw new Falha(403, 'trocar_senha');

  const daConta = rotasConta(b, metodo, url, corpo, u);
  if (daConta !== undefined) return daConta;
  if (chamada === 'POST /api/arquivos') return enviarArquivo(b, corpo, u);
  const arquivo = /^GET \/api\/arquivos\/(\d+)$/.exec(chamada);
  if (arquivo)
    return abrirArquivo(b, Number(arquivo[1]), u, [
      ...eventosVisiveis(b, u),
      ...comunicadosVisiveis(b, u),
      ...contratosVisiveis(b, permissoesDe(b, u)),
    ]);

  const resposta =
    rotasBusca(b, metodo, url, corpo, exigir, u) ??
    rotasLivros(b, metodo, url, corpo, exigir) ??
    rotasAnotacoes(b, metodo, url, corpo, exigir, u) ??
    rotasAlunos(b, metodo, url, corpo, exigir, u) ??
    rotasEquipe(b, metodo, url, corpo, exigir, u) ??
    rotasAnoLetivo(b, metodo, url, corpo, exigir, u) ??
    rotasReposicoes(b, metodo, url, corpo, exigir, u) ??
    rotasNotas(b, metodo, url, corpo, exigir, u) ??
    rotasPainel(b, metodo, url, corpo, exigir, u) ??
    rotasAndamento(b, metodo, url, corpo, exigir, u) ??
    rotasComunicados(b, metodo, url, corpo, exigir, u) ??
    rotasNotificacoes(b, metodo, url, corpo, exigir, u) ??
    rotasCalendario(b, metodo, url, corpo, exigir, u) ??
    rotasPlanejamento(b, metodo, url, corpo, exigir, u) ??
    rotasFrequencia(b, metodo, url, corpo, exigir, u) ??
    rotasFalhas(b, metodo, url, corpo, exigir, u) ??
    rotasBackups(b, metodo, url, corpo, exigir, u) ??
    rotasLgpd(b, metodo, url, corpo, exigir, u) ??
    rotasSeguranca(b, metodo, url, corpo, exigir, u) ??
    rotasUsuarios(b, metodo, url, corpo, exigir, u) ??
    rotasGerador(b, metodo, url, corpo, exigir, u) ??
    rotasTv(b, metodo, url, corpo, exigir, u) ??
    rotasChampions(b, metodo, url, corpo, exigir, u) ??
    rotasClube(b, metodo, url, corpo, exigir, u) ??
    rotasThematic(b, metodo, url, corpo, exigir, u) ??
    rotasSolicitacoes(b, metodo, url, corpo, exigir, u) ??
    rotasFotos(b, metodo, url, corpo, exigir, u) ??
    rotasRelatorios(b, metodo, url, corpo, exigir, u) ??
    rotasDocumentos(b, metodo, url, corpo, exigir, u) ??
    rotasProximoLivro(b, metodo, url, corpo, exigir, u) ??
    rotasMatriculas(b, metodo, url, corpo, exigir, u) ??
    rotasConfiguracoes(b, metodo, url, corpo, exigir, u) ??
    rotasTurmas(b, metodo, url, corpo, exigir, u);
  if (resposta === undefined) throw new Falha(404, 'nao_encontrado');
  return resposta;
}

/** O navegador guarda poucos megabytes; o limite só existe na simulação. */
function gravarBanco(b: Banco): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(b));
  } catch {
    throw new Falha(507, 'armazenamento_cheio');
  }
}

function paraBlob(dataUrl: string): Blob {
  const [cabecalho, dados] = dataUrl.split(',');
  const bytes = Uint8Array.from(atob(dados), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: /^data:([^;]*)/.exec(cabecalho)![1] });
}

async function lerEnvio(url: string, arquivo: File): Promise<unknown> {
  if (url === '/api/arquivos') return lerArquivo(arquivo);
  if (!ROTA_DO_PDF.test(url)) return lerPlanilha(arquivo);
  const inicio = await arquivo.slice(0, 1024).text();
  return { nome: arquivo.name, tamanho: arquivo.size, inicio } satisfies PdfEnviado;
}
/** Os PDFs ficam fora do banco simulado: depois da resposta, o arquivo acompanha a ficha. */
async function moverPdf(metodo: string, url: string, corpo: unknown): Promise<Blob | undefined> {
  if (url === '/api/demo/restaurar') await apagarPdfs();
  const rota = ROTA_DO_PDF.exec(url);
  if (!rota) return undefined;
  const [livroId, parte, lacuna] = [Number(rota[1]), rota[2] as PartePdf | undefined, rota[3]];
  // As provas já guardadas nos navegadores da escola estão sem a parte no nome.
  const id = !parte ? livroId : `${livroId}/${parte === 'provas' ? lacuna : `gabaritos/${lacuna}`}`;
  if (metodo === 'GET') {
    const bytes = await lerPdf(id);
    if (!bytes) throw new Falha(404, 'nao_encontrado');
    return new Blob([bytes], { type: 'application/pdf' });
  }
  if (metodo === 'DELETE') await apagarPdf(id);
  if (metodo === 'PUT') {
    const bytes = await ((corpo as FormData).get('arquivo') as File).arrayBuffer();
    await guardarPdf(id, bytes).catch(() => {
      const atual = lerBanco();
      const livro = atual.livros.find((l) => l.id === livroId)!;
      if (parte) delete livro[CAMPO_PDF[parte]]?.[lacuna];
      else livro.pdf = null;
      gravarBanco(atual);
      throw new Falha(507, 'armazenamento_cheio');
    });
  }
  return undefined;
}

async function atender(
  metodo: string,
  url: string,
  corpo: unknown,
): Promise<HttpResponse<unknown>> {
  // Ler o arquivo é assíncrono: resolve antes de abrir o banco, para não gravar uma cópia velha por cima.
  const entrada =
    corpo instanceof FormData
      ? await lerEnvio(url, corpo.get('arquivo') as File)
      : structuredClone(corpo);
  if (metodo === 'GET' && url === '/api/alunos/importacao/modelo')
    return new HttpResponse({ status: 200, body: await modeloPlanilha() });
  const banco = lerBanco();
  conferirSessoes(banco, url !== '/api/notificacoes');
  let body: unknown;
  try {
    body = structuredClone(responder(banco, metodo, url, entrada) ?? null);
    // Nada assíncrono entre ler e gravar: outra chamada entraria no meio e uma apagaria a outra.
    gravarBanco(banco);
  } catch (e) {
    // Também na falha: tentativas de login erradas precisam ficar registradas.
    if (e instanceof Falha && e.codigo !== 'armazenamento_cheio') gravarBanco(banco);
    throw e;
  }
  const pdf = await moverPdf(metodo, url, corpo);
  if (pdf) return new HttpResponse({ status: 200, body: pdf });
  if (metodo === 'GET' && /^\/api\/(arquivos|(tv\/)?fotos\/\w+)\/\d+$/.test(url))
    return new HttpResponse({ status: 200, body: paraBlob(body as string) });
  return new HttpResponse({ status: 200, body });
}

export const apiSimulada: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);
  return from(atender(req.method, req.url, req.body)).pipe(
    catchError((e: unknown) => {
      if (!(e instanceof Falha)) console.error('[api simulada]', e);
      const { status, codigo, dados } = e instanceof Falha ? e : new Falha(500, 'servidor');
      return throwError(
        () => new HttpErrorResponse({ status, url: req.url, error: { status, codigo, dados } }),
      );
    }),
    materialize(),
    delay(250),
    dematerialize(),
  );
};
