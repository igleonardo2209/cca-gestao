import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Andamento, AndamentoDaTurma } from './modelos';

@Injectable({ providedIn: 'root' })
export class AndamentoService {
  private readonly http = inject(HttpClient);

  listar = () => firstValueFrom(this.http.get<Andamento[]>('/api/andamento'));
  obter = (turmaId: number) =>
    firstValueFrom(this.http.get<AndamentoDaTurma>(`/api/turmas/${turmaId}/andamento`));
  gravarMeta = (turmaId: number, paginas: number | null) =>
    firstValueFrom(this.http.put<AndamentoDaTurma>(`/api/turmas/${turmaId}/meta`, { paginas }));
}
