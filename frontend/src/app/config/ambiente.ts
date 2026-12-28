import { HttpInterceptorFn } from '@angular/common/http';
import { apiSimulada } from '../../mock/api-simulada';

/** Etapa 1: a API é simulada. O build de produção troca este arquivo por ambiente.producao.ts. */
export const ambiente: { demonstracao: boolean; interceptors: HttpInterceptorFn[] } = {
  demonstracao: true,
  interceptors: [apiSimulada],
};
