import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  DadosThematic,
  DiaThematic,
  FolhaThematic,
  NotaThematic,
  NovasThematics,
  PainelThematic,
  ThematicsDaTurma,
} from './modelos';

@Injectable({ providedIn: 'root' })
export class ThematicService {
  private readonly http = inject(HttpClient);

  listar = () => firstValueFrom(this.http.get<PainelThematic>('/api/thematic'));
  daTurma = (id: number) =>
    firstValueFrom(this.http.get<ThematicsDaTurma>(`/api/thematic/turmas/${id}`));
  dia = (data: string) => firstValueFrom(this.http.get<DiaThematic>(`/api/thematic/dias/${data}`));
  marcar = (d: NovasThematics) => firstValueFrom(this.http.post<object>('/api/thematic', d));
  folha = (id: number) => firstValueFrom(this.http.get<FolhaThematic>(`/api/thematic/${id}`));
  editar = (id: number, d: DadosThematic) =>
    firstValueFrom(this.http.put<FolhaThematic>(`/api/thematic/${id}`, d));
  apagar = (id: number) => firstValueFrom(this.http.delete<object>(`/api/thematic/${id}`));
  lancar = (id: number, notas: NotaThematic[]) =>
    firstValueFrom(this.http.put<FolhaThematic>(`/api/thematic/${id}/notas`, notas));
}
