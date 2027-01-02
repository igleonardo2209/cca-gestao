import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import {
  Acesso,
  AlertaSeguranca,
  ChaveDoisFatores,
  PainelSeguranca,
  RegistroAuditoria,
  SegurancaDaConta,
  SessaoAberta,
} from './modelos';

@Injectable({ providedIn: 'root' })
export class SegurancaService {
  private readonly http = inject(HttpClient);
  private readonly uma = <T>(o: Observable<T>) => firstValueFrom(o);

  painel = () => this.uma(this.http.get<PainelSeguranca>('/api/seguranca'));
  tratar = (id: number, conclusao: string) =>
    this.uma(this.http.put<AlertaSeguranca>(`/api/seguranca/alertas/${id}`, { conclusao }));
  acessos = () => this.uma(this.http.get<Acesso[]>('/api/seguranca/acessos'));
  auditoria = () => this.uma(this.http.get<RegistroAuditoria[]>('/api/seguranca/auditoria'));
  sessoes = () => this.uma(this.http.get<SessaoAberta[]>('/api/seguranca/sessoes'));
  encerrar = (id: number) =>
    this.uma(this.http.delete<SessaoAberta[]>(`/api/seguranca/sessoes/${id}`));

  conta = () => this.uma(this.http.get<SegurancaDaConta>('/api/conta/seguranca'));
  encerrarMinha = (id: number) =>
    this.uma(this.http.delete<SegurancaDaConta>(`/api/conta/sessoes/${id}`));
  encerrarOutras = () => this.uma(this.http.delete<SegurancaDaConta>('/api/conta/sessoes'));
  iniciarDoisFatores = (senha: string) =>
    this.uma(this.http.post<ChaveDoisFatores>('/api/conta/dois-fatores', { senha }));
  confirmarDoisFatores = (codigo: string) =>
    this.uma(this.http.put<{ reservas: string[] }>('/api/conta/dois-fatores', { codigo }));
  desligarDoisFatores = (senha: string) =>
    this.uma(this.http.post<SegurancaDaConta>('/api/conta/dois-fatores/desligar', { senha }));
}
