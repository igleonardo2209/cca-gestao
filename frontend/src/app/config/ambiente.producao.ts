import { HttpInterceptorFn } from '@angular/common/http';

export const ambiente: { demonstracao: boolean; interceptors: HttpInterceptorFn[] } = {
  demonstracao: false,
  interceptors: [],
};
