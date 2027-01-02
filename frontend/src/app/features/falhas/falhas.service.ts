import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { FalhaDoSistema, ResumoDasFalhas } from './modelos';

@Injectable({ providedIn: 'root' })
export class FalhasService {
  private readonly http = inject(HttpClient);

  todas = () => firstValueFrom(this.http.get<FalhaDoSistema[]>('/api/falhas'));
  resumo = () => firstValueFrom(this.http.get<ResumoDasFalhas>('/api/falhas/resumo'));
  cuidar = (id: number, emAndamento: boolean) =>
    firstValueFrom(this.http.put<FalhaDoSistema>(`/api/falhas/${id}/andamento`, { emAndamento }));
  resolver = (id: number, nota: string) =>
    firstValueFrom(this.http.put<FalhaDoSistema>(`/api/falhas/${id}`, { nota }));
}
