import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CriteriosEnviados, Material } from './modelos';

@Injectable({ providedIn: 'root' })
export class MateriaisService {
  private readonly http = inject(HttpClient);

  listar = () => firstValueFrom(this.http.get<Material[]>('/api/materiais'));
  obter = (id: number) => firstValueFrom(this.http.get<Material>(`/api/materiais/${id}`));
  gravarCriterios = (id: number, c: CriteriosEnviados) =>
    firstValueFrom(this.http.put<Material>(`/api/materiais/${id}/criterios`, c));
  descartarRascunho = (id: number) =>
    firstValueFrom(this.http.delete<Material>(`/api/materiais/${id}/criterios/rascunho`));
}
