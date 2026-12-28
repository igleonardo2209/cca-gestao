import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  AlunoEmRisco,
  Aniversariante,
  DadosGraficos,
  FiltrosGraficos,
  Painel,
  PreferenciasPainel,
} from './modelos';

@Injectable({ providedIn: 'root' })
export class PainelService {
  private readonly http = inject(HttpClient);

  obter = () => firstValueFrom(this.http.get<Painel>('/api/painel'));
  graficos = (f: FiltrosGraficos) =>
    firstValueFrom(
      this.http.get<DadosGraficos>(
        `/api/painel/graficos?${new HttpParams({ fromObject: { ...f } })}`,
      ),
    );
  salvar = (p: PreferenciasPainel) =>
    firstValueFrom(this.http.put<PreferenciasPainel>('/api/painel/preferencias', p));
  restaurar = () => firstValueFrom(this.http.delete('/api/painel/preferencias'));
  riscos = (filtro: { aluno?: number; turma?: number } = {}) =>
    firstValueFrom(
      this.http.get<AlunoEmRisco[]>(`/api/riscos?${new HttpParams({ fromObject: { ...filtro } })}`),
    );
  aniversariantes = (mes: number) =>
    firstValueFrom(this.http.get<Aniversariante[]>(`/api/aniversariantes?mes=${mes}`));
}
