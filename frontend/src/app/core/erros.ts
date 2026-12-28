import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { ErrorHandler, inject, Injectable } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { Problema } from './modelos';
import { SessaoService } from './sessao.service';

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

/** Último recurso: registra o que ninguém tratou. Na Etapa 2 envia o registro à API. */
@Injectable()
export class RegistroDeErros implements ErrorHandler {
  handleError(erro: unknown): void {
    console.error('[cca]', erro);
  }
}
