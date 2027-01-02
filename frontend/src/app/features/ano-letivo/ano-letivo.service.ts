import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AcaoFechamento, AnoLetivo, Destino, DetalheAno, Fechamento } from './modelos';

@Injectable({ providedIn: 'root' })
export class AnoLetivoService {
  private readonly http = inject(HttpClient);

  listar = () => firstValueFrom(this.http.get<AnoLetivo[]>('/api/anos'));
  obter = (ano: number) => firstValueFrom(this.http.get<DetalheAno>(`/api/anos/${ano}`));
  criar = (a: AnoLetivo) => firstValueFrom(this.http.post<AnoLetivo>('/api/anos', a));
  gravar = (a: AnoLetivo) => firstValueFrom(this.http.put<AnoLetivo>(`/api/anos/${a.ano}`, a));

  fechamento = (turmaId: string) =>
    firstValueFrom(this.http.get<Fechamento>(`/api/turmas/${turmaId}/fechamento`));
  avancar = (turmaId: string, acao: AcaoFechamento, destino?: Destino) =>
    firstValueFrom(
      this.http.post<Fechamento>(`/api/turmas/${turmaId}/fechamento`, { acao, ...destino }),
    );
  reabrir = (turmaId: string, motivo: string) =>
    firstValueFrom(
      this.http.post<Fechamento>(`/api/turmas/${turmaId}/fechamento/reabrir`, { motivo }),
    );
}
