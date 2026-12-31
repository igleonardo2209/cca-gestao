import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { FalhaDoSistema } from './modelos';

@Injectable({ providedIn: 'root' })
export class FalhasService {
  private readonly http = inject(HttpClient);

  todas = () => firstValueFrom(this.http.get<FalhaDoSistema[]>('/api/falhas'));
  resolver = (id: number, nota: string) =>
    firstValueFrom(this.http.put<FalhaDoSistema>(`/api/falhas/${id}`, { nota }));
}
