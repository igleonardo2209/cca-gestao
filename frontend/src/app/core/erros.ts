import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { ErrorHandler, inject, Injectable, Injector } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ambiente } from '../config/ambiente';
import { Problema } from './modelos';
import { SessaoService } from './sessao.service';
import { versaoNovaACaminho } from './versao-nova';

const POR_STATUS: Record<number, string> = {
  0: 'rede',
  400: 'dados_invalidos',
  401: 'sessao_expirada',
  403: 'sem_permissao',
  404: 'nao_encontrado',
  409: 'conflito',
  429: 'muitas_tentativas',
};

export class ErroApi extends Error {
  constructor(readonly problema: Problema) {
    super(problema.codigo);
  }
}

export function paraErroApi(erro: unknown): ErroApi {
  if (erro instanceof ErroApi) return erro;
  if (!(erro instanceof HttpErrorResponse)) return new ErroApi({ status: 500, codigo: 'servidor' });
  const corpo = erro.error as Partial<Problema> | null;
  return new ErroApi({
    status: erro.status,
    codigo:
      typeof corpo?.codigo === 'string' ? corpo.codigo : (POR_STATUS[erro.status] ?? 'servidor'),
    dados: corpo?.dados,
    correlacao: corpo?.correlacao,
  });
}

/** Converte toda falha HTTP em ErroApi e encerra a sessão local quando o servidor não a reconhece. */
export const errosInterceptor: HttpInterceptorFn = (req, next) => {
  const sessao = inject(SessaoService);
  return next(req).pipe(
    catchError((e: unknown) => {
      const erro = paraErroApi(e);
      if (erro.problema.status === 401 && !req.url.startsWith('/api/sessao')) sessao.expirar();
      return throwError(() => erro);
    }),
  );
};

export interface ResumoDoErro {
  tipo: string;
  codigo?: string;
  correlacao?: string;
  onde: string[];
}

/** Só o que serve para achar a falha. A mensagem fica de fora: pode citar nome, CPF ou endereço. */
export function resumoDoErro(erro: unknown): ResumoDoErro {
  const causa = (erro as { rejection?: unknown } | null)?.rejection ?? erro;
  if (causa instanceof ErroApi || causa instanceof HttpErrorResponse) {
    const { codigo, correlacao } = paraErroApi(causa).problema;
    return { tipo: 'api', codigo, correlacao, onde: [] };
  }
  if (!(causa instanceof Error)) return { tipo: typeof causa, onde: [] };
  const onde = causa.stack?.match(/[\w-]{1,60}\.js:\d{1,7}:\d{1,7}/g) ?? [];
  return {
    tipo: /^[A-Za-z]{1,40}$/.test(causa.name) ? causa.name : 'Error',
    onde: onde.slice(0, 5),
  };
}

/** O endereço sem o que identifica alguém: /alunos/12/editar vira /alunos/n/editar. */
export const telaSemNumeros = (caminho: string): string =>
  caminho
    .split('/')
    .map((p) => (/^[a-z-]{0,30}$/.test(p) ? p : 'n'))
    .join('/')
    .slice(0, 80);

/** Último recurso: registra o que ninguém tratou e avisa o servidor. */
@Injectable()
export class RegistroDeErros implements ErrorHandler {
  private readonly injetor = inject(Injector);
  private readonly enviados = new Set<string>();

  handleError(erro: unknown): void {
    console.error('[cca]', ambiente.demonstracao ? erro : resumoDoErro(erro));
    if (!ambiente.demonstracao && !versaoNovaACaminho()) this.enviar(resumoDoErro(erro));
  }

  /** Cada falha vai uma vez, e no máximo dez por abertura do sistema: uma que se repete não inunda. */
  private enviar(resumo: ResumoDoErro): void {
    const corpo = { ...resumo, tela: telaSemNumeros(location.pathname) };
    const chave = JSON.stringify({ ...corpo, correlacao: null });
    if (this.enviados.size >= 10 || this.enviados.has(chave)) return;
    // Os serviços são pedidos só agora: eles também podem falhar ao nascer.
    try {
      if (!this.injetor.get(SessaoService).atual()) return;
      this.enviados.add(chave);
      this.injetor
        .get(HttpClient)
        .post('/api/erros', corpo)
        .subscribe({ error: () => undefined });
    } catch {
      // Sem o servidor, fica o registro do navegador.
    }
  }
}
