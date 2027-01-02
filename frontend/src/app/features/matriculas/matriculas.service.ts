import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  AlunoParaContrato,
  Assinatura,
  ContratoAberto,
  ContratoResumo,
  OpcoesContrato,
  PainelMatriculas,
  PedidoContrato,
  PeriodoRematricula,
} from './modelos';

@Injectable({ providedIn: 'root' })
export class MatriculasService {
  private readonly http = inject(HttpClient);

  painel = () => firstValueFrom(this.http.get<PainelMatriculas>('/api/matriculas'));
  alunos = () => firstValueFrom(this.http.get<AlunoParaContrato[]>('/api/matriculas/alunos'));
  doAluno = (id: number) =>
    firstValueFrom(this.http.get<ContratoResumo[]>(`/api/matriculas/aluno/${id}`));
  opcoes = (id: number) =>
    firstValueFrom(this.http.get<OpcoesContrato>(`/api/matriculas/opcoes/${id}`));
  obter = (id: number) => firstValueFrom(this.http.get<ContratoAberto>(`/api/matriculas/${id}`));
  previa = (p: PedidoContrato) =>
    firstValueFrom(this.http.post<ContratoAberto>('/api/matriculas/previa', p));
  emitir = (p: PedidoContrato) =>
    firstValueFrom(this.http.post<ContratoAberto>('/api/matriculas', p));
  assinar = (id: number, a: Assinatura) =>
    firstValueFrom(this.http.put<ContratoAberto>(`/api/matriculas/${id}/assinatura`, a));
  cancelar = (id: number, motivo: string) =>
    firstValueFrom(
      this.http.post<ContratoAberto>(`/api/matriculas/${id}/cancelamento`, { motivo }),
    );
  gravarPeriodo = (p: PeriodoRematricula) =>
    firstValueFrom(this.http.put<PainelMatriculas>('/api/matriculas/periodo', p));
}
