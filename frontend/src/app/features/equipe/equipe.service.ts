import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Ausencia, Colaborador, DadosColaborador, TipoEquipe } from './modelos';

@Injectable({ providedIn: 'root' })
export class EquipeService {
  private readonly http = inject(HttpClient);

  listar = (tipo: TipoEquipe) => firstValueFrom(this.http.get<Colaborador[]>(`/api/${tipo}`));
  obter = (tipo: TipoEquipe, id: number) =>
    firstValueFrom(this.http.get<Colaborador>(`/api/${tipo}/${id}`));
  criar = (tipo: TipoEquipe, c: DadosColaborador) =>
    firstValueFrom(this.http.post<Colaborador>(`/api/${tipo}`, c));
  gravar = (tipo: TipoEquipe, id: number, c: DadosColaborador) =>
    firstValueFrom(this.http.put<Colaborador>(`/api/${tipo}/${id}`, c));
  registrarAusencia = (id: number, a: Omit<Ausencia, 'id'>) =>
    firstValueFrom(this.http.post<Colaborador>(`/api/professores/${id}/ausencias`, a));
  removerAusencia = (id: number, ausencia: number) =>
    firstValueFrom(this.http.delete<Colaborador>(`/api/professores/${id}/ausencias/${ausencia}`));
}
