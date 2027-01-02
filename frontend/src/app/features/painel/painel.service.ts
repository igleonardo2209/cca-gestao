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
  private readonly pedidas = new Map<string, Promise<AlunoEmRisco[]>>();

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
  /** Dois cartões do dashboard usam a mesma lista: enquanto um pedido não volta, o outro espera por ele. */
  riscos(filtro: { aluno?: number; turma?: number } = {}): Promise<AlunoEmRisco[]> {
    const rota = `/api/riscos?${new HttpParams({ fromObject: { ...filtro } })}`;
    const pedida = this.pedidas.get(rota);
    if (pedida) return pedida;
    const nova = firstValueFrom(this.http.get<AlunoEmRisco[]>(rota)).finally(() =>
      this.pedidas.delete(rota),
    );
    this.pedidas.set(rota, nova);
    return nova;
  }
  aniversariantes = (mes: number) =>
    firstValueFrom(this.http.get<Aniversariante[]>(`/api/aniversariantes?mes=${mes}`));
}
