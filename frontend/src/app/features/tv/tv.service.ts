import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import {
  AjustesTv,
  ControleTv,
  CriterioChampions,
  DadosAvisoTv,
  HistoricoChampions,
  ItemSemana,
  Periodo,
  SemanaChampions,
  TelaTv,
} from './modelos';

@Injectable({ providedIn: 'root' })
export class TvService {
  private readonly http = inject(HttpClient);
  private readonly uma = <T>(o: Observable<T>) => firstValueFrom(o);

  tela = () => this.uma(this.http.get<TelaTv>('/api/tv'));
  controle = () => this.uma(this.http.get<ControleTv>('/api/tv/controle'));
  ajustar = (a: AjustesTv) => this.uma(this.http.put<ControleTv>('/api/tv/ajustes', a));
  gravarAviso = (id: number | null, d: DadosAvisoTv) =>
    this.uma(
      id
        ? this.http.put<ControleTv>(`/api/tv/avisos/${id}`, d)
        : this.http.post<ControleTv>('/api/tv/avisos', d),
    );
  apagarAviso = (id: number) => this.uma(this.http.delete<ControleTv>(`/api/tv/avisos/${id}`));

  gravarCriterio = (id: number | null, d: Omit<CriterioChampions, 'id'>) =>
    this.uma(
      id
        ? this.http.put<CriterioChampions[]>(`/api/champions/criterios/${id}`, d)
        : this.http.post<CriterioChampions[]>('/api/champions/criterios', d),
    );
  apagarCriterio = (id: number) =>
    this.uma(this.http.delete<CriterioChampions[]>(`/api/champions/criterios/${id}`));
  historico = (periodo: Periodo) =>
    this.uma(this.http.get<HistoricoChampions>(`/api/champions/historico/${periodo}`));
  semana = (data: string) =>
    this.uma(this.http.get<SemanaChampions>(`/api/champions/semanas/${data}`));
  lancar = (semana: string, turmaId: number, itens: ItemSemana[]) =>
    this.uma(
      this.http.put<SemanaChampions>(`/api/champions/semanas/${semana}/turmas/${turmaId}`, {
        itens,
      }),
    );
}
