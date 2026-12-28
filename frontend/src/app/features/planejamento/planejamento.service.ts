import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AulaPlanejada, PendenciasPlano, PlanoDaAula, PlanoEnviado } from './modelos';

const plano = (turmaId: number, data: string) => `/api/turmas/${turmaId}/planos/${data}`;

@Injectable({ providedIn: 'root' })
export class PlanejamentoService {
  private readonly http = inject(HttpClient);

  aulas = (de: string, ate: string) =>
    firstValueFrom(this.http.get<AulaPlanejada[]>(`/api/planejamento?de=${de}&ate=${ate}`));
  pendencias = () => firstValueFrom(this.http.get<PendenciasPlano>('/api/planejamento/pendencias'));
  obter = (turmaId: number, data: string) =>
    firstValueFrom(this.http.get<PlanoDaAula>(plano(turmaId, data)));
  gravar = (turmaId: number, data: string, e: PlanoEnviado) =>
    firstValueFrom(this.http.put<PlanoDaAula>(plano(turmaId, data), e));
  comentar = (turmaId: number, data: string, texto: string, pedeAjuste: boolean) =>
    firstValueFrom(
      this.http.post<PlanoDaAula>(`${plano(turmaId, data)}/comentarios`, { texto, pedeAjuste }),
    );
}
