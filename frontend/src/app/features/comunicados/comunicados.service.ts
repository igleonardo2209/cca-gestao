import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Comunicado, ComunicadoResumo, DadosComunicado } from './modelos';

@Injectable({ providedIn: 'root' })
export class ComunicadosService {
  private readonly http = inject(HttpClient);

  listar = () => firstValueFrom(this.http.get<ComunicadoResumo[]>('/api/comunicados'));
  obter = (id: number) => firstValueFrom(this.http.get<Comunicado>(`/api/comunicados/${id}`));
  gravar = (id: number | null, c: DadosComunicado) =>
    firstValueFrom(
      id
        ? this.http.put<Comunicado>(`/api/comunicados/${id}`, c)
        : this.http.post<Comunicado>('/api/comunicados', c),
    );
  excluir = (id: number) => firstValueFrom(this.http.delete(`/api/comunicados/${id}`));
  confirmar = (id: number) =>
    firstValueFrom(this.http.post<Comunicado>(`/api/comunicados/${id}/leitura`, {}));
}
