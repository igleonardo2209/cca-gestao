import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DadosEvento, Evento } from './modelos';

@Injectable({ providedIn: 'root' })
export class CalendarioService {
  private readonly http = inject(HttpClient);

  listar = (de: string, ate: string) =>
    firstValueFrom(this.http.get<Evento[]>(`/api/calendario?de=${de}&ate=${ate}`));
  obter = (id: number) => firstValueFrom(this.http.get<Evento>(`/api/eventos/${id}`));
  gravar = (id: number | null, e: DadosEvento) =>
    firstValueFrom(
      id
        ? this.http.put<Evento>(`/api/eventos/${id}`, e)
        : this.http.post<Evento>('/api/eventos', e),
    );
  excluir = (id: number) => firstValueFrom(this.http.delete(`/api/eventos/${id}`));
}
